// All SQL lives here. Rows are converted to the shapes the views already use
// (string _id, money in rands, tax rate as a fraction), so controllers stay simple.
import crypto from "node:crypto";
import { pool } from "./pool.js";
import { seal, unseal } from "../core/secrets.js";

const rows = async (sql, params = []) => (await pool.query(sql, params)).rows;
const one = async (sql, params) => (await rows(sql, params))[0] || null;
const num = (v) => (/^\d+$/.test(String(v)) ? Number(v) : 0); // bad ids match nothing

async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

/* ---------------- Users ---------------- */
const mapUser = (r) => r && { _id: String(r.id), name: r.name, email: r.email, password: r.password_hash };

export const Users = {
  byId: async (id) => mapUser(await one("SELECT * FROM users WHERE id = $1", [num(id)])),
  byEmail: async (email) => mapUser(await one("SELECT * FROM users WHERE lower(email) = lower($1)", [email])),
  create: async ({ name, email, password }) =>
    mapUser(await one("INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3) RETURNING *", [name, email, password]))
};

/* ---------------- Clients ---------------- */
const mapClient = (r) =>
  r && {
    _id: String(r.id), userId: String(r.user_id), clientNumber: r.client_number, name: r.name,
    email: r.email ?? "", phone: r.phone ?? "", company: r.company ?? "", vatNumber: r.vat_number ?? "", address: r.address ?? "", notes: r.notes ?? ""
  };

export const Clients = {
  list: async (u, q = "") => {
    const p = [num(u)];
    let where = "";
    if (q) {
      p.push(`%${q.replace(/[\\%_]/g, "\\$&")}%`);
      where = "AND (name ILIKE $2 OR COALESCE(company,'') ILIKE $2 OR COALESCE(email,'') ILIKE $2 OR client_number ILIKE $2)";
    }
    return (await rows(`SELECT * FROM clients WHERE user_id = $1 ${where} ORDER BY client_number`, p)).map(mapClient);
  },
  get: async (u, id) => mapClient(await one("SELECT * FROM clients WHERE user_id = $1 AND id = $2", [num(u), num(id)])),
  create: async (u, c) =>
    mapClient(await one(
      `INSERT INTO clients (user_id, client_number, name, email, phone, company, address, notes, vat_number)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [num(u), c.clientNumber, c.name, c.email, c.phone, c.company, c.address, c.notes, c.vatNumber || null])),
  update: async (u, id, c) =>
    mapClient(await one(
      `UPDATE clients SET name=$3, email=$4, phone=$5, company=$6, address=$7, notes=$8, vat_number=$9
       WHERE user_id = $1 AND id = $2 RETURNING *`,
      [num(u), num(id), c.name, c.email, c.phone, c.company, c.address, c.notes, c.vatNumber || null])),
  remove: async (u, id) => (await pool.query("DELETE FROM clients WHERE user_id = $1 AND id = $2", [num(u), num(id)])).rowCount
};

/* ---------------- Settings ---------------- */
const mapSettings = (r) => ({
  businessName: r?.business_name ?? "", address: r?.address ?? "", vatNumber: r?.vat_number ?? "", bankDetails: r?.bank_details ?? "",
  invoicePrefix: r?.invoice_prefix ?? "INV", defaultDueDays: r?.default_due_days ?? 14, defaultTaxRate: Number(r?.default_tax_rate ?? 15),
  theme: r?.theme ?? "light", accent: r?.accent ?? "blue",
  payfastMerchantId: r?.payfast_merchant_id ?? "", payfastSandbox: r?.payfast_sandbox ?? true,
  payfastReady: Boolean(r?.payfast_merchant_id && r?.payfast_merchant_key)
});

export const Settings = {
  get: async (u) => mapSettings(await one("SELECT * FROM settings WHERE user_id = $1", [num(u)])),

  // The decrypted PayFast details, for server use only (never sent to a page).
  payfast: async (u) => {
    const r = await one("SELECT payfast_merchant_id, payfast_merchant_key, payfast_passphrase, payfast_sandbox FROM settings WHERE user_id = $1", [num(u)]);
    if (!r?.payfast_merchant_id || !r.payfast_merchant_key) return null;
    return { merchantId: r.payfast_merchant_id, merchantKey: unseal(r.payfast_merchant_key), passphrase: unseal(r.payfast_passphrase), sandbox: r.payfast_sandbox };
  },

  // Blank key/passphrase means "keep what is saved". clear wipes all PayFast details.
  savePayfast: async (u, v) =>
    pool.query(
      `UPDATE settings SET
         payfast_merchant_id  = CASE WHEN $6::boolean THEN NULL ELSE $2 END,
         payfast_sandbox      = $3,
         payfast_merchant_key = CASE WHEN $6::boolean THEN NULL ELSE COALESCE($4, payfast_merchant_key) END,
         payfast_passphrase   = CASE WHEN $6::boolean THEN NULL ELSE COALESCE($5, payfast_passphrase) END
       WHERE user_id = $1`,
      [num(u), v.merchantId || null, v.sandbox, v.merchantKey ? seal(v.merchantKey) : null, v.passphrase ? seal(v.passphrase) : null, v.clear]
    ),
  save: async (u, v) =>
    pool.query(
      `INSERT INTO settings (user_id, business_name, address, vat_number, bank_details, invoice_prefix, default_due_days, default_tax_rate, theme, accent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (user_id) DO UPDATE SET business_name=$2, address=$3, vat_number=$4, bank_details=$5,
         invoice_prefix=$6, default_due_days=$7, default_tax_rate=$8, theme=$9, accent=$10`,
      [num(u), v.businessName, v.address, v.vatNumber, v.bankDetails, v.invoicePrefix, v.defaultDueDays, v.defaultTaxRate, v.theme, v.accent]
    )
};

/* ---------------- Invoices ---------------- */
// A Pending invoice past its due date is shown as Overdue automatically.
const SELECT = `
  SELECT i.*, c.name AS client_name, COALESCE(c.company, '') AS client_company, c.client_number,
    to_char(i.issue_date, 'YYYY-MM-DD') AS issue, to_char(i.due_date, 'YYYY-MM-DD') AS due,
    CASE WHEN i.status = 'Pending' AND i.due_date < CURRENT_DATE THEN 'Overdue' ELSE i.status END AS shown_status,
    COALESCE((SELECT SUM(amount_cents) FROM payments WHERE invoice_id = i.id), 0) AS paid_cents,
    COALESCE((SELECT json_agg(json_build_object('id', id, 'amount', amount_cents / 100.0, 'paidOn', to_char(paid_on, 'YYYY-MM-DD'),
                                                'method', method, 'note', COALESCE(note, '')) ORDER BY paid_on, id)
              FROM payments WHERE invoice_id = i.id), '[]') AS payments,
    COALESCE((SELECT json_agg(json_build_object('description', description, 'quantity', quantity, 'price', unit_price_cents / 100.0) ORDER BY position)
              FROM invoice_items WHERE invoice_id = i.id), '[]') AS items
  FROM invoices i JOIN clients c ON c.id = i.client_id`;

const mapInvoice = (r) => {
  if (!r) return r;
  const total = Number(r.total_cents);
  const paid = Number(r.paid_cents);
  return {
    _id: String(r.id), userId: String(r.user_id), clientId: String(r.client_id), invoiceNumber: r.invoice_number,
    clientName: r.client_name, clientCompany: r.client_company, clientNumber: r.client_number,
    issueDate: r.issue, dueDate: r.due, status: r.shown_status, notes: r.notes ?? "",
    taxRate: Number(r.tax_rate) / 100, subtotal: Number(r.subtotal_cents) / 100, tax: Number(r.tax_cents) / 100, total: total / 100,
    paid: paid / 100, balance: (total - paid) / 100, payments: r.payments, items: r.items, payToken: r.pay_token ?? ""
  };
};

// Work in cents: line = qty x unit price, tax rounded once on the subtotal.
function money(items, rate) {
  const subtotal = items.reduce((sum, i) => sum + Math.round(i.quantity * Math.round(i.price * 100)), 0);
  const tax = Math.round(subtotal * rate);
  return { subtotal, tax, total: subtotal + tax };
}

const putItems = (c, invoiceId, items) =>
  c.query(
    `INSERT INTO invoice_items (invoice_id, position, description, quantity, unit_price_cents)
     SELECT $1::int, * FROM unnest($2::int[], $3::text[], $4::numeric[], $5::bigint[])`,
    [invoiceId, items.map((_, k) => k), items.map((i) => i.description), items.map((i) => i.quantity), items.map((i) => Math.round(i.price * 100))]
  );

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
const paidSoFar = async (c, id) => Number((await c.query("SELECT COALESCE(SUM(amount_cents), 0) AS s FROM payments WHERE invoice_id = $1", [id])).rows[0].s);
const addPayment = (c, id, cents, method, note, date = today()) =>
  c.query("INSERT INTO payments (invoice_id, amount_cents, paid_on, method, note) VALUES ($1,$2,$3,$4,$5)", [id, cents, date, method, note || null]);
const lockInvoice = async (c, u, id) =>
  (await c.query("SELECT id, status, total_cents FROM invoices WHERE user_id = $1 AND id = $2 FOR UPDATE", [num(u), num(id)])).rows[0];

const nextSeq = async (q, u) => Number((await q.query("SELECT COALESCE(MAX(seq),0) + 1 AS n FROM invoices WHERE user_id = $1", [num(u)])).rows[0].n);
const label = (prefix, seq) => `${prefix}-${String(seq).padStart(3, "0")}`;

export const Invoices = {
  // filters: { q, status, from, to }. Status filters use the shown status (so "Overdue" works).
  list: async (u, f = {}) => {
    const p = [num(u)];
    const where = [];
    const add = (v) => (p.push(v), `$${p.length}`);
    if (f.q) {
      const t = add(`%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
      where.push(`(t.invoice_number ILIKE ${t} OR t.client_name ILIKE ${t} OR t.client_company ILIKE ${t})`);
    }
    if (f.status) where.push(`t.shown_status = ${add(f.status)}`);
    if (f.from) where.push(`t.issue_date >= ${add(f.from)}::date`);
    if (f.to) where.push(`t.issue_date <= ${add(f.to)}::date`);
    const sql = `SELECT * FROM (${SELECT} WHERE i.user_id = $1) t ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY t.seq DESC`;
    return (await rows(sql, p)).map(mapInvoice);
  },
  get: async (u, id) => mapInvoice(await one(`${SELECT} WHERE i.user_id = $1 AND i.id = $2`, [num(u), num(id)])),
  // Used by the public pay page and the PayFast notification (no logged-in user there).
  getAny: async (id) => mapInvoice(await one(`${SELECT} WHERE i.id = $1`, [num(id)])),
  byToken: async (token) => mapInvoice(await one(`${SELECT} WHERE i.pay_token = $1`, [token])),
  // A new random link; the previous one stops working.
  newPayToken: async (u, id) =>
    (await one("UPDATE invoices SET pay_token = $3 WHERE user_id = $1 AND id = $2 RETURNING pay_token", [num(u), num(id), crypto.randomBytes(24).toString("base64url")]))?.pay_token ?? null,
  previewNumber: async (u, prefix) => label(prefix, await nextSeq(pool, u)),

  // The number is assigned inside the transaction (locked per user) so two saves can't collide.
  create: (u, inv, prefix) =>
    tx(async (c) => {
      await c.query("SELECT pg_advisory_xact_lock($1)", [num(u)]);
      const seq = await nextSeq(c, u);
      const t = money(inv.items, inv.taxRate);
      const { rows: [r] } = await c.query(
        `INSERT INTO invoices (user_id, client_id, seq, invoice_number, issue_date, due_date, status, tax_rate, subtotal_cents, tax_cents, total_cents, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [num(u), num(inv.clientId), seq, label(prefix, seq), inv.issueDate, inv.dueDate, inv.status, inv.taxRate * 100, t.subtotal, t.tax, t.total, inv.notes || null]
      );
      await putItems(c, r.id, inv.items);
      if (inv.status === "Paid" && t.total > 0) await addPayment(c, r.id, t.total, "Other", "Marked as paid");
      return String(r.id);
    }),

  update: (u, id, inv) =>
    tx(async (c) => {
      const cur = await lockInvoice(c, u, id);
      if (!cur) return false;
      const t = money(inv.items, inv.taxRate);
      const paid = await paidSoFar(c, cur.id);
      if (t.total < paid) throw Object.assign(new Error("Total is below the payments already received"), { code: "BELOW_PAID", paid });
      let status = inv.status;
      if (status === "Paid" && paid < t.total) await addPayment(c, cur.id, t.total - paid, "Other", "Marked as paid");
      else if (status !== "Paid" && paid > 0 && paid >= t.total) status = "Paid";
      await c.query(
        `UPDATE invoices SET client_id=$2, issue_date=$3, due_date=$4, status=$5, tax_rate=$6,
           subtotal_cents=$7, tax_cents=$8, total_cents=$9, notes=$10 WHERE id = $1`,
        [cur.id, num(inv.clientId), inv.issueDate, inv.dueDate, status, inv.taxRate * 100, t.subtotal, t.tax, t.total, inv.notes || null]
      );
      await c.query("DELETE FROM invoice_items WHERE invoice_id = $1", [cur.id]);
      await putItems(c, cur.id, inv.items);
      return true;
    }),

  remove: async (u, id) => (await pool.query("DELETE FROM invoices WHERE user_id = $1 AND id = $2", [num(u), num(id)])).rowCount
};

/* ---------------- Payments ---------------- */
// Each function returns { error } or { ok }. A fully paid invoice becomes Paid; removing a payment reopens it.
export const Payments = {
  // A payment confirmed by PayFast. The PayFast reference is unique, so a repeated notification is ignored.
  fromGateway: (invoiceId, p) =>
    tx(async (c) => {
      const inv = (await c.query("SELECT id, status, total_cents FROM invoices WHERE id = $1 FOR UPDATE", [num(invoiceId)])).rows[0];
      if (!inv) return { error: "Invoice not found." };
      const balance = Number(inv.total_cents) - (await paidSoFar(c, inv.id));
      if (inv.status === "Paid" || balance <= 0) return { error: "Invoice is already paid." };
      if (p.cents > balance) return { error: "Payment is more than the balance, needs a manual check." };
      const ins = await c.query(
        `INSERT INTO payments (invoice_id, amount_cents, paid_on, method, note, reference) VALUES ($1,$2,$3,'PayFast',$4,$5)
         ON CONFLICT (reference) WHERE reference IS NOT NULL DO NOTHING`,
        [inv.id, p.cents, today(), p.note, p.reference]
      );
      if (!ins.rowCount) return { ok: true, duplicate: true };
      await c.query("UPDATE invoices SET status = $2 WHERE id = $1", [inv.id, p.cents === balance ? "Paid" : inv.status === "Draft" ? "Pending" : inv.status]);
      return { ok: true };
    }),

  add: (u, invoiceId, p) =>
    tx(async (c) => {
      const inv = await lockInvoice(c, u, invoiceId);
      if (!inv) return { error: "Invoice not found." };
      if (inv.status === "Paid") return { error: "This invoice is already fully paid." };
      const balance = Number(inv.total_cents) - (await paidSoFar(c, inv.id));
      const cents = Math.round(p.amount * 100);
      if (!(cents > 0)) return { error: "Enter an amount above zero." };
      if (cents > balance) return { error: `That is more than the balance of R${(balance / 100).toFixed(2)}.` };
      await addPayment(c, inv.id, cents, p.method, p.note, p.paidOn);
      const status = cents === balance ? "Paid" : inv.status === "Draft" ? "Pending" : inv.status;
      await c.query("UPDATE invoices SET status = $2 WHERE id = $1", [inv.id, status]);
      return { ok: true, full: cents === balance };
    }),

  payInFull: (u, invoiceId) =>
    tx(async (c) => {
      const inv = await lockInvoice(c, u, invoiceId);
      if (!inv) return { error: "Invoice not found." };
      const balance = Number(inv.total_cents) - (await paidSoFar(c, inv.id));
      if (inv.status === "Paid" || balance <= 0) return { error: "This invoice is already fully paid." };
      await addPayment(c, inv.id, balance, "Other", "Marked as paid");
      await c.query("UPDATE invoices SET status = 'Paid' WHERE id = $1", [inv.id]);
      return { ok: true };
    }),

  remove: (u, invoiceId, paymentId) =>
    tx(async (c) => {
      const inv = await lockInvoice(c, u, invoiceId);
      if (!inv) return { error: "Invoice not found." };
      const del = await c.query("DELETE FROM payments WHERE id = $1 AND invoice_id = $2", [num(paymentId), inv.id]);
      if (!del.rowCount) return { error: "Payment not found." };
      if (inv.status === "Paid" && (await paidSoFar(c, inv.id)) < Number(inv.total_cents)) {
        await c.query("UPDATE invoices SET status = 'Pending' WHERE id = $1", [inv.id]);
      }
      return { ok: true };
    })
};

/* ---------------- Reports ---------------- */
// Draft invoices are not issued yet, so reports leave them out. Amounts come back in cents.
const ISSUED = "i.user_id = $1 AND i.status <> 'Draft' AND i.issue_date BETWEEN $2::date AND $3::date";
const PAID_BY_INVOICE = "LEFT JOIN (SELECT invoice_id, SUM(amount_cents) AS paid FROM payments GROUP BY invoice_id) pd ON pd.invoice_id = i.id";

export const Reports = {
  overview: async (u, from, to) => {
    const p = [num(u), from, to];
    const [totals] = await rows(
      `SELECT COUNT(*)::int AS n, COALESCE(SUM(i.subtotal_cents),0) AS subtotal, COALESCE(SUM(i.tax_cents),0) AS tax, COALESCE(SUM(i.total_cents),0) AS total
       FROM invoices i WHERE ${ISSUED}`, p);
    const [received] = await rows(
      `SELECT COALESCE(SUM(pay.amount_cents),0) AS received FROM payments pay JOIN invoices i ON i.id = pay.invoice_id
       WHERE i.user_id = $1 AND pay.paid_on BETWEEN $2::date AND $3::date`, p);
    const invoicedByMonth = await rows(
      `SELECT to_char(i.issue_date,'YYYY-MM') AS month, SUM(i.subtotal_cents) AS subtotal, SUM(i.tax_cents) AS tax, SUM(i.total_cents) AS total
       FROM invoices i WHERE ${ISSUED} GROUP BY 1`, p);
    const receivedByMonth = await rows(
      `SELECT to_char(pay.paid_on,'YYYY-MM') AS month, SUM(pay.amount_cents) AS received FROM payments pay JOIN invoices i ON i.id = pay.invoice_id
       WHERE i.user_id = $1 AND pay.paid_on BETWEEN $2::date AND $3::date GROUP BY 1`, p);
    const topClients = await rows(
      `SELECT c.name, COUNT(*)::int AS n, SUM(i.total_cents) AS total, SUM(i.total_cents - COALESCE(pd.paid,0)) AS outstanding
       FROM invoices i JOIN clients c ON c.id = i.client_id ${PAID_BY_INVOICE}
       WHERE ${ISSUED} GROUP BY c.id, c.name ORDER BY total DESC LIMIT 5`, p);
    // Unpaid balances right now, grouped by how late they are (not limited to the period).
    const aging = await rows(
      `SELECT bucket, COUNT(*)::int AS n, SUM(bal) AS balance FROM (
         SELECT CASE WHEN i.due_date >= CURRENT_DATE THEN 'Not due yet'
                     WHEN CURRENT_DATE - i.due_date <= 30 THEN '1 to 30 days late'
                     WHEN CURRENT_DATE - i.due_date <= 60 THEN '31 to 60 days late'
                     WHEN CURRENT_DATE - i.due_date <= 90 THEN '61 to 90 days late'
                     ELSE 'Over 90 days late' END AS bucket,
                i.total_cents - COALESCE(pd.paid,0) AS bal
         FROM invoices i ${PAID_BY_INVOICE} WHERE i.user_id = $1 AND i.status IN ('Pending','Overdue')
       ) t WHERE bal > 0 GROUP BY bucket`, [num(u)]);
    return { totals, received: received.received, invoicedByMonth, receivedByMonth, topClients, aging };
  }
};
