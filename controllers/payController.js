import { Invoices, Clients, Settings, Payments, Users } from "../db/store.js";
import { paymentFields, processUrl, verifyItn, confirmWithPayfast, isPayfastIp } from "../core/payfast.js";
import { notFound, baseUrl } from "./helpers.js";

const MIN_RANDS = 5; // PayFast's minimum payment
const tokenOk = (t) => /^[A-Za-z0-9_-]{20,64}$/.test(t);

async function load(req) {
  if (!tokenOk(req.params.token)) return null;
  const invoice = await Invoices.byToken(req.params.token);
  if (!invoice) return null;
  const [business, owner, creds] = await Promise.all([Settings.get(invoice.userId), Users.byId(invoice.userId), Settings.payfast(invoice.userId)]);
  return { invoice, creds, seller: business.businessName || owner?.name || "your supplier" };
}

const show = (res, ctx, state, extra = {}) =>
  res.render("pay/index", { layout: false, title: `Invoice ${ctx.invoice.invoiceNumber}`, state, invoice: ctx.invoice, seller: ctx.seller, ...extra });

const PayController = {
  // Public page a client opens from the link the business shares.
  async page(req, res) {
    const ctx = await load(req);
    if (!ctx) return notFound(res);
    const { invoice, creds } = ctx;
    if (invoice.status === "Paid" || invoice.balance <= 0) return show(res, ctx, "paid");
    if (invoice.status === "Draft" || !creds) return show(res, ctx, "unavailable", { message: "Online payment isn't available for this invoice right now." });
    if (invoice.balance < MIN_RANDS) return show(res, ctx, "unavailable", { message: "Online payments start at R5.00. Please pay this small balance another way." });

    const buyer = await Clients.get(invoice.userId, invoice.clientId);
    const fields = paymentFields({ creds, base: baseUrl(req), token: req.params.token, invoice, buyer, sellerName: ctx.seller });
    return show(res, ctx, "ready", { action: processUrl(creds.sandbox), fields, sandbox: creds.sandbox });
  },

  async thanks(req, res) {
    const ctx = await load(req);
    return ctx ? show(res, ctx, "thanks") : notFound(res);
  },

  // PayFast's server-to-server notification. Always answers 200; only records a payment if every check passes.
  async itn(req, res) {
    const body = req.body ?? {};
    try {
      const invoice = await Invoices.getAny(body.m_payment_id);
      const creds = invoice && (await Settings.payfast(invoice.userId));
      const why = await problem(req, body, invoice, creds);
      if (why) {
        console.error(`PayFast ITN rejected (${why}) for payment ${body.m_payment_id}`);
      } else {
        const result = await Payments.fromGateway(invoice._id, {
          cents: Math.round(Number(body.amount_gross) * 100),
          reference: `payfast:${body.pf_payment_id}`,
          note: `PayFast payment ${body.pf_payment_id}`
        });
        if (result.error) console.error(`PayFast ITN not recorded: ${result.error} (invoice ${invoice._id})`);
      }
    } catch (e) {
      console.error("PayFast ITN failed:", e);
    }
    return res.status(200).send("OK");
  }
};

// Returns a short reason if the notification should not be trusted, or "" if it is fine.
async function problem(req, body, invoice, creds) {
  if (!invoice || !creds) return "unknown invoice or PayFast not set up";
  if (process.env.PAYFAST_CHECK_SOURCE === "true" && !(await isPayfastIp(req.ip))) return "not from a PayFast server";
  if (!verifyItn(body, creds.passphrase)) return "bad signature";
  if (String(body.merchant_id) !== String(creds.merchantId)) return "merchant mismatch";
  if (body.payment_status !== "COMPLETE") return `status ${body.payment_status}`;
  const cents = Math.round(Number(body.amount_gross) * 100);
  if (!(cents > 0) || cents > Math.round(invoice.balance * 100)) return "amount does not match the balance";
  if (!(await confirmWithPayfast(body, creds.sandbox))) return "PayFast did not confirm";
  return "";
}

export default PayController;
