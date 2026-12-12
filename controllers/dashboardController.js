import { Invoices, Clients } from "../db/store.js";
import { page, fail, uid } from "./helpers.js";

const DashboardController = {
  async index(req, res) {
    try {
      const [clients, invoices] = await Promise.all([Clients.list(uid(req)), Invoices.list(uid(req))]);
      const sum = (list) => list.reduce((s, i) => s + i.total, 0);
      const statusCounts = { Draft: 0, Pending: 0, Paid: 0, Overdue: 0 };
      const byMonth = {};
      for (const i of invoices) {
        statusCounts[i.status]++;
        const month = i.issueDate.slice(0, 7);
        byMonth[month] = (byMonth[month] ?? 0) + i.total;
      }
      return page(req, res, "dashboard/index", "Dashboard", {
        totalClients: clients.length,
        totalInvoices: invoices.length,
        totalInvoiced: sum(invoices),
        totalPaid: invoices.reduce((t, i) => t + i.paid, 0), // money actually received
        totalOutstanding: invoices.filter((i) => i.status === "Pending" || i.status === "Overdue").reduce((t, i) => t + i.balance, 0),
        statusCounts,
        monthlyRevenue: Object.entries(byMonth).sort(([a], [b]) => a.localeCompare(b)).map(([month, total]) => ({ month, total })),
        recentInvoices: invoices.slice(0, 5) // newest first
      });
    } catch (e) {
      return fail(req, res, "/auth/login", e, "Unable to load your dashboard.");
    }
  }
};

export default DashboardController;
