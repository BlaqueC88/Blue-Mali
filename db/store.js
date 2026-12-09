// All SQL lives here. Rows are converted to the shapes the views already use
// (string _id, money in rands, tax rate as a fraction), so controllers stay simple.
import { pool } from "./pool.js";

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
    email: r.email ?? "", phone: r.phone ?? "", company: r.company ?? "", address: r.address ?? "", notes: r.notes ?? ""
  };

export const Clients = {
  list: async (u) => (await rows("SELECT * FROM clients WHERE user_id = $1 ORDER BY client_number", [num(u)])).map(mapClient),
  get: async (u, id) => mapClient(await one("SELECT * FROM clients WHERE user_id = $1 AND id = $2", [num(u), num(id)])),
  create: async (u, c) =>
    mapClient(await one(
      `INSERT INTO clients (user_id, client_number, name, email, phone, company, address, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [num(u), c.clientNumber, c.name, c.email, c.phone, c.company, c.address, c.notes])),
  update: async (u, id, c) =>
    mapClient(await one(
      `UPDATE clients SET name=$3, email=$4, phone=$5, company=$6, address=$7, notes=$8
       WHERE user_id = $1 AND id = $2 RETURNING *`,
      [num(u), num(id), c.name, c.email, c.phone, c.company, c.address, c.notes])),
  remove: async (u, id) => (await pool.query("DELETE FROM clients WHERE user_id = $1 AND id = $2", [num(u), num(id)])).rowCount
};

/* ---------------- Settings ---------------- */
const mapSettings = (r) => ({
  businessName: r?.business_name ?? "", address: r?.address ?? "", vatNumber: r?.vat_number ?? "", bankDetails: r?.bank_details ?? "",
  invoicePrefix: r?.invoice_prefix ?? "INV", defaultDueDays: r?.default_due_days ?? 14, defaultTaxRate: Number(r?.default_tax_rate ?? 15),
  theme: r?.theme ?? "light", accent: r?.accent ?? "blue"
});

export const Settings = {
  get: async (u) => mapSettings(await one("SELECT * FROM settings WHERE user_id = $1", [num(u)])),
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
  SELECT i.*,
    to_char(i.issue_date, 'YYYY-MM-DD') AS issue, to_char(i.due_date, 'YYYY-MM-DD') AS due,
    CASE WHEN i.status = 'Pending' AND i.due_date < CURRENT_DATE THEN 'Overdue' ELSE i.status END AS shown_status,
    COALESCE((SELECT json_agg(json_build_object('description', description, 'quantity', quantity, 'price', unit_price_cents / 100.0) ORDER BY position)
              FROM invoice_items WHERE invoice_id = i.id), '[]') AS items
  FROM invoices i`;

const mapInvoice = (r) =>
  r && {
    _id: String(r.id), userId: String(r.user_id), clientId: String(r.client_id), invoiceNumber: r.invoice_number,
    issueDate: r.issue, dueDate: r.due, status: r.shown_status, notes: r.notes ?? "",
    taxRate: Number(r.tax_rate) / 100, subtotal: Number(r.subtotal_cents) / 100, tax: Number(r.tax_cents) / 100,
    total: Number(r.total_cents) / 100, items: r.items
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

const nextSeq = async (q, u) => Number((await q.query("SELECT COALESCE(MAX(seq),0) + 1 AS n FROM invoices WHERE user_id = $1", [num(u)])).rows[0].n);
const label = (prefix, seq) => `${prefix}-${String(seq).padStart(3, "0")}`;

export const Invoices = {
  list: async (u) => (await rows(`${SELECT} WHERE i.user_id = $1 ORDER BY i.seq DESC`, [num(u)])).map(mapInvoice),
  get: async (u, id) => mapInvoice(await one(`${SELECT} WHERE i.user_id = $1 AND i.id = $2`, [num(u), num(id)])),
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
      return String(r.id);
    }),

  update: (u, id, inv) =>
    tx(async (c) => {
      const t = money(inv.items, inv.taxRate);
      const { rows: [r] } = await c.query(
        `UPDATE invoices SET client_id=$3, issue_date=$4, due_date=$5, status=$6, tax_rate=$7,
           subtotal_cents=$8, tax_cents=$9, total_cents=$10, notes=$11
         WHERE user_id = $1 AND id = $2 RETURNING id`,
        [num(u), num(id), num(inv.clientId), inv.issueDate, inv.dueDate, inv.status, inv.taxRate * 100, t.subtotal, t.tax, t.total, inv.notes || null]
      );
      if (!r) return false;
      await c.query("DELETE FROM invoice_items WHERE invoice_id = $1", [r.id]);
      await putItems(c, r.id, inv.items);
      return true;
    }),

  setStatus: async (u, id, status) => (await pool.query("UPDATE invoices SET status = $3 WHERE user_id = $1 AND id = $2", [num(u), num(id), status])).rowCount,
  remove: async (u, id) => (await pool.query("DELETE FROM invoices WHERE user_id = $1 AND id = $2", [num(u), num(id)])).rowCount
};
