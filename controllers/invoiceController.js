import Invoice from "../models/invoice.js";
import { Invoices, Clients } from "../db/store.js";
import { page, notFound, fail, uid } from "./helpers.js";

const STATUSES = ["Draft", "Pending", "Paid", "Overdue"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const day = (offset = 0) => new Date(Date.now() + offset * 864e5).toLocaleDateString("en-CA"); // YYYY-MM-DD, local time

// Turn the posted form into clean numbers. Tax arrives as a percentage, is kept as a fraction.
function readForm(b) {
  const raw = b.items ?? [];
  const items = (Array.isArray(raw) ? raw : Object.values(raw)).map((i) => ({
    description: String(i.description ?? "").trim(), quantity: Number(i.quantity), price: Number(i.price)
  }));
  return {
    clientId: b.clientId, status: b.status, issueDate: b.issueDate, dueDate: b.dueDate,
    notes: b.notes ?? "", items, taxRate: (Number(b.taxRate) || 0) / 100
  };
}

// Checks the model's validator doesn't cover (it lets NaN and unknown statuses through).
function extraErrors(d) {
  const e = {};
  if (!STATUSES.includes(d.status)) e.status = "Choose a valid status.";
  if (!DATE.test(d.issueDate ?? "")) e.issueDate = "Choose a valid issue date.";
  if (!DATE.test(d.dueDate ?? "")) e.dueDate = "Choose a valid due date.";
  else if (DATE.test(d.issueDate ?? "") && d.dueDate < d.issueDate) e.dueDate = "The due date can't be before the issue date.";
  if (!(d.taxRate >= 0 && d.taxRate <= 1)) e.taxRate = "Tax must be between 0 and 100%.";
  d.items.forEach((i, k) => {
    if (!i.description) e[`items.${k}.description`] = "Description is required.";
    if (!Number.isFinite(i.quantity) || i.quantity <= 0) e[`items.${k}.quantity`] = "Quantity must be more than 0.";
    if (!Number.isFinite(i.price) || i.price < 0) e[`items.${k}.price`] = "Price must be 0 or more.";
  });
  return e;
}

async function check(req, res, form) {
  const errors = extraErrors(form);
  if (!form.items.length) res.locals.error = ["Add at least one item to the invoice."];
  if (!(await Clients.get(uid(req), form.clientId))) errors.clientId = "Please choose one of your clients.";
  if (Object.keys(errors).length || !form.items.length) return { valid: false, errors };
  // The number is assigned when saving, so a placeholder satisfies the schema here.
  return Invoice.prepare({ ...form, userId: String(uid(req)), invoiceNumber: "pending" });
}

// Paid invoices are a financial record: they can't be edited until reopened.
const locked = (req, res, invoice) => {
  req.flash("error", "Paid invoices are locked. Reopen the invoice if you need to change it.");
  return res.redirect(`/invoices/${invoice._id}`);
};

const InvoiceController = {
  async index(req, res) {
    try {
      return page(req, res, "invoices/index", "Invoices", { invoices: await Invoices.list(uid(req)) });
    } catch (e) {
      return fail(req, res, "/dashboard", e, "Unable to load your invoices.");
    }
  },

  async createPage(req, res) {
    const settings = req.settings;
    return page(req, res, "invoices/create", "Create Invoice", {
      clients: await Clients.list(uid(req)),
      data: {
        invoiceNumber: await Invoices.previewNumber(uid(req), settings.invoicePrefix),
        status: "Draft", issueDate: day(), dueDate: day(settings.defaultDueDays), clientId: "",
        items: [{ description: "", quantity: 1, price: "" }], taxRate: settings.defaultTaxRate, notes: ""
      }
    });
  },

  async create(req, res) {
    const form = readForm(req.body);
    const settings = req.settings;
    const result = await check(req, res, form);
    if (!result.valid) {
      return page(req, res, "invoices/create", "Create Invoice", {
        clients: await Clients.list(uid(req)), errors: result.errors,
        data: { ...form, taxRate: form.taxRate * 100, invoiceNumber: await Invoices.previewNumber(uid(req), settings.invoicePrefix) }
      }, 400);
    }
    try {
      const id = await Invoices.create(uid(req), form, settings.invoicePrefix);
      req.flash("success", "Invoice created successfully.");
      return res.redirect(`/invoices/${id}`);
    } catch (e) {
      return fail(req, res, "/invoices/create", e, "Something went wrong while creating the invoice.");
    }
  },

  async show(req, res) {
    const invoice = await Invoices.get(uid(req), req.params.id);
    if (!invoice) return notFound(res);
    return page(req, res, "invoices/show", `Invoice ${invoice.invoiceNumber}`, { invoice, client: await Clients.get(uid(req), invoice.clientId) });
  },

  async editPage(req, res) {
    const invoice = await Invoices.get(uid(req), req.params.id);
    if (!invoice) return notFound(res);
    if (invoice.status === "Paid") return locked(req, res, invoice);
    return page(req, res, "invoices/edit", "Edit Invoice", { invoice, clients: await Clients.list(uid(req)) });
  },

  async update(req, res) {
    const existing = await Invoices.get(uid(req), req.params.id);
    if (!existing) return notFound(res);
    if (existing.status === "Paid") return locked(req, res, existing);
    const form = readForm(req.body);
    const result = await check(req, res, form);
    if (!result.valid) {
      return page(req, res, "invoices/edit", "Edit Invoice", {
        clients: await Clients.list(uid(req)), errors: result.errors,
        invoice: { ...existing, ...form } // invoice number stays as saved
      }, 400);
    }
    try {
      await Invoices.update(uid(req), existing._id, form);
      req.flash("success", "Invoice updated successfully.");
      return res.redirect(`/invoices/${existing._id}`);
    } catch (e) {
      return fail(req, res, `/invoices/${existing._id}/edit`, e, "Something went wrong while updating the invoice.");
    }
  },

  // Mark as paid, or reopen a paid invoice (back to Pending).
  async setStatus(req, res) {
    const invoice = await Invoices.get(uid(req), req.params.id);
    if (!invoice) return notFound(res);
    const next = req.body.status;
    if (next !== "Paid" && next !== "Pending") return fail(req, res, `/invoices/${invoice._id}`, null, "Unknown status.");
    await Invoices.setStatus(uid(req), invoice._id, next);
    req.flash("success", next === "Paid" ? "Invoice marked as paid." : "Invoice reopened.");
    return res.redirect(`/invoices/${invoice._id}`);
  },

  async delete(req, res) {
    try {
      await Invoices.remove(uid(req), req.params.id);
      req.flash("success", "Invoice deleted.");
    } catch (e) {
      console.error("Failed to delete invoice:", e);
      req.flash("error", "Couldn't delete the invoice.");
    }
    return res.redirect("/invoices");
  }
};

export default InvoiceController;
