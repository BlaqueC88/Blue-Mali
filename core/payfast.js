import crypto from "node:crypto";
import dns from "node:dns/promises";

const host = (sandbox) => (sandbox ? "https://sandbox.payfast.co.za" : "https://www.payfast.co.za");
export const processUrl = (sandbox) => `${host(sandbox)}/eng/process`;

// PayFast signs "PHP urlencode" style: spaces become +, everything except letters, digits and -_. is %XX.
const encode = (v) =>
  encodeURIComponent(String(v)).replace(/%20/g, "+").replace(/[!'()*~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

const query = (pairs) => pairs.map(([k, v]) => `${k}=${encode(v)}`).join("&");

// MD5 of the url-encoded pairs (in order), plus the passphrase if the merchant has one.
export function sign(pairs, passphrase) {
  let s = query(pairs);
  if (passphrase) s += `&passphrase=${encode(String(passphrase).trim())}`;
  return crypto.createHash("md5").update(s).digest("hex");
}

// The hidden fields of the payment form, in PayFast's documented order, signature last. Empty fields are left out.
export function paymentFields({ creds, base, token, invoice, buyer, sellerName }) {
  const raw = [
    ["merchant_id", creds.merchantId],
    ["merchant_key", creds.merchantKey],
    ["return_url", `${base}/pay/${token}/thanks`],
    ["cancel_url", `${base}/pay/${token}`],
    ["notify_url", `${base}/payfast/itn`],
    ["name_first", String(buyer?.name ?? "").slice(0, 100)],
    ["email_address", buyer?.email],
    ["m_payment_id", invoice._id],
    ["amount", invoice.balance.toFixed(2)],
    ["item_name", `Invoice ${invoice.invoiceNumber}`.slice(0, 100)],
    ["item_description", `Payment to ${sellerName}`.slice(0, 255)],
    ["custom_str1", token]
  ];
  const pairs = raw.map(([k, v]) => [k, String(v ?? "").trim()]).filter(([, v]) => v !== "");
  return [...pairs, ["signature", sign(pairs, creds.passphrase)]];
}

// ITN check 1: the signature over every field PayFast sent (in the order received).
export function verifyItn(body, passphrase) {
  const pairs = Object.entries(body).filter(([k]) => k !== "signature");
  const expected = Buffer.from(sign(pairs, passphrase));
  const got = Buffer.from(String(body.signature ?? "").toLowerCase());
  return expected.length === got.length && crypto.timingSafeEqual(expected, got);
}

// ITN check: ask PayFast itself whether it sent this notification ("VALID").
export async function confirmWithPayfast(body, sandbox) {
  const pairs = Object.entries(body).filter(([k]) => k !== "signature");
  const res = await fetch(`${host(sandbox)}/eng/query/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: query(pairs)
  });
  return (await res.text()).trim() === "VALID";
}

// Optional ITN check: the request must come from one of PayFast's servers.
const PAYFAST_HOSTS = ["www.payfast.co.za", "sandbox.payfast.co.za", "w1w.payfast.co.za", "w2w.payfast.co.za"];
export async function isPayfastIp(ip) {
  const lists = await Promise.all(PAYFAST_HOSTS.map((h) => dns.resolve4(h).catch(() => [])));
  return lists.flat().includes(String(ip).replace(/^::ffff:/, ""));
}
