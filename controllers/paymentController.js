import { Payments } from "../db/store.js";
import { uid } from "./helpers.js";

const METHODS = ["EFT", "Cash", "Card", "PayFast", "Other"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Every action ends back on the invoice page with a message.
const done = (req, res, id, result, success) => {
  req.flash(result.error ? "error" : "success", result.error || success);
  return res.redirect(`/invoices/${id}`);
};

const PaymentController = {
  async add(req, res) {
    const b = req.body;
    const payment = { amount: Number(b.amount), paidOn: b.paidOn, method: b.method, note: String(b.note ?? "").trim().slice(0, 200) };
    if (!Number.isFinite(payment.amount)) return done(req, res, req.params.id, { error: "Enter a valid amount." });
    if (!DATE.test(payment.paidOn ?? "")) return done(req, res, req.params.id, { error: "Choose a valid payment date." });
    if (!METHODS.includes(payment.method)) return done(req, res, req.params.id, { error: "Choose a payment method." });
    const result = await Payments.add(uid(req), req.params.id, payment);
    return done(req, res, req.params.id, result, result.full ? "Payment recorded. The invoice is now fully paid." : "Payment recorded.");
  },

  async payInFull(req, res) {
    return done(req, res, req.params.id, await Payments.payInFull(uid(req), req.params.id), "Invoice marked as paid.");
  },

  async remove(req, res) {
    return done(req, res, req.params.id, await Payments.remove(uid(req), req.params.id, req.params.paymentId), "Payment removed.");
  }
};

export default PaymentController;
