import { Reports, Invoices } from "../db/store.js";
import { page, fail, uid } from "./helpers.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const iso = (d) => d.toLocaleDateString("en-CA");
const rands = (cents) => Number(cents ?? 0) / 100;
const BUCKETS = ["Not due yet", "1 to 30 days late", "31 to 60 days late", "61 to 90 days late", "Over 90 days late"];

const PRESETS = [
  ["this-month", "This month"], ["last-month", "Last month"], ["last-3-months", "Last 3 months"], ["this-year", "This year"], ["last-year", "Last year"]
];

// Either a custom from/to, or one of the quick ranges (default: this year).
function period(q) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const ranges = {
    "this-month": [new Date(y, m, 1), new Date(y, m + 1, 0)],
    "last-month": [new Date(y, m - 1, 1), new Date(y, m, 0)],
    "last-3-months": [new Date(y, m - 2, 1), new Date(y, m + 1, 0)],
    "this-year": [new Date(y, 0, 1), new Date(y, 11, 31)],
    "last-year": [new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)]
  };
  if (DATE.test(q.from ?? "") && DATE.test(q.to ?? "") && q.from <= q.to) return { from: q.from, to: q.to, preset: "" };
  const preset = ranges[q.range] ? q.range : "this-year";
  const [from, to] = ranges[preset].map(iso);
  return { from, to, preset };
}

// Every month in the range (even empty ones), so the chart has no gaps. Capped at the last 36 months.
function monthList(from, to) {
  const list = [];
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  const [ey, em] = to.slice(0, 7).split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    list.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) { m = 1; y++; }
  }
  return list.slice(-36);
}

const cell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stops spreadsheets running a client name as a formula
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const ReportController = {
  async page(req, res) {
    try {
      const range = period(req.query);
      const d = await Reports.overview(uid(req), range.from, range.to);

      const byMonth = (rows, key) => Object.fromEntries(rows.map((r) => [r.month, r]));
      const inv = byMonth(d.invoicedByMonth);
      const rec = byMonth(d.receivedByMonth);
      const months = monthList(range.from, range.to).map((month) => ({
        month,
        subtotal: rands(inv[month]?.subtotal), tax: rands(inv[month]?.tax), total: rands(inv[month]?.total), received: rands(rec[month]?.received)
      }));

      const aging = BUCKETS.map((bucket) => {
        const row = d.aging.find((a) => a.bucket === bucket);
        return { bucket, n: row?.n ?? 0, balance: rands(row?.balance) };
      });

      return page(req, res, "reports/index", "Reports", {
        range, presets: PRESETS, months, aging,
        summary: { count: d.totals.n, subtotal: rands(d.totals.subtotal), tax: rands(d.totals.tax), total: rands(d.totals.total), received: rands(d.received) },
        outstanding: aging.reduce((t, a) => t + a.balance, 0),
        topClients: d.topClients.map((c) => ({ name: c.name, n: c.n, total: rands(c.total), outstanding: rands(c.outstanding) }))
      });
    } catch (e) {
      return fail(req, res, "/dashboard", e, "Unable to load your reports.");
    }
  },

  // One row per issued invoice in the period, for your accountant or a spreadsheet.
  async exportCsv(req, res) {
    try {
      const { from, to } = period(req.query);
      const invoices = (await Invoices.list(uid(req), { from, to })).filter((i) => i.status !== "Draft").reverse();
      const header = ["Invoice", "Client", "Issue date", "Due date", "Status", "Subtotal", "VAT", "Total", "Paid", "Balance"];
      const money = (n) => n.toFixed(2);
      const lines = [header.join(",")].concat(
        invoices.map((i) => [cell(i.invoiceNumber), cell(i.clientName), i.issueDate, i.dueDate, cell(i.status), money(i.subtotal), money(i.tax), money(i.total), money(i.paid), money(i.balance)].join(","))
      );
      res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="blue-mali-invoices-${from}-to-${to}.csv"` });
      return res.send("\uFEFF" + lines.join("\r\n"));
    } catch (e) {
      return fail(req, res, "/reports", e, "Unable to export your invoices.");
    }
  }
};

export default ReportController;
