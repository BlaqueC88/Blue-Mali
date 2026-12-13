import Client from "../models/client.js";
import { Clients } from "../db/store.js";
import { page, notFound, fail, uid } from "./helpers.js";

// Only these fields are accepted from the form.
const fields = (b) => ({
  name: b.name, email: b.email, phone: b.phone, company: b.company, address: b.address, notes: b.notes,
  vatNumber: String(b.vatNumber ?? "").replace(/\s+/g, "")
});
// South African VAT numbers have 10 digits and start with 4.
const vatCheck = (v) => (v && !/^4\d{9}$/.test(v) ? { vatNumber: "A South African VAT number has 10 digits and starts with 4." } : {});
const emailTaken = (e) => e.code === "23505" && e.constraint === "clients_user_email_key";

const ClientController = {
  async index(req, res) {
    try {
      const q = String(req.query.q ?? "").trim().slice(0, 60);
      return page(req, res, "clients/index", "Clients", { clients: await Clients.list(uid(req), q), q });
    } catch (e) {
      return fail(req, res, "/dashboard", e, "Unable to load your clients.");
    }
  },

  createPage: (req, res) => page(req, res, "clients/create", "Add Client"),

  async create(req, res) {
    const data = fields(req.body);
    const redo = (errors) => page(req, res, "clients/create", "Add Client", { errors, data }, 400);
    const result = Client.prepare({ ...data, userId: String(uid(req)) }, await Clients.list(uid(req)));
    const vat = vatCheck(data.vatNumber);
    if (!result.valid || vat.vatNumber) return redo({ ...(result.errors || {}), ...vat });
    try {
      await Clients.create(uid(req), result.data);
      req.flash("success", "Client created successfully.");
      return res.redirect("/clients");
    } catch (e) {
      if (emailTaken(e)) return redo({ email: "A client with this email already exists." });
      return fail(req, res, "/clients/create", e, "Something went wrong while creating the client.");
    }
  },

  // Used by the client picker on the invoice form (returns JSON).
  async quickCreate(req, res) {
    const data = { ...fields(req.body ?? {}), address: "", notes: "" };
    const result = Client.prepare({ ...data, userId: String(uid(req)) }, await Clients.list(uid(req)));
    if (!result.valid) return res.status(400).json({ errors: result.errors });
    try {
      const c = await Clients.create(uid(req), result.data);
      return res.status(201).json({ client: { _id: c._id, clientNumber: c.clientNumber, name: c.name, company: c.company, email: c.email } });
    } catch (e) {
      if (emailTaken(e)) return res.status(400).json({ errors: { email: "A client with this email already exists." } });
      console.error("Quick client create failed:", e);
      return res.status(500).json({ errors: { form: "Couldn't save the client." } });
    }
  },

  async show(req, res) {
    const client = await Clients.get(uid(req), req.params.id);
    return client ? page(req, res, "clients/show", client.name, { client }) : notFound(res);
  },

  async editPage(req, res) {
    const client = await Clients.get(uid(req), req.params.id);
    return client ? page(req, res, "clients/edit", "Edit Client", { client, data: client }) : notFound(res);
  },

  async update(req, res) {
    const client = await Clients.get(uid(req), req.params.id);
    if (!client) return notFound(res);
    const data = fields(req.body);
    const redo = (errors) => page(req, res, "clients/edit", "Edit Client", { client, data, errors }, 400);
    const result = Client.prepare({ ...data, userId: String(uid(req)), clientNumber: client.clientNumber }, []);
    const vat = vatCheck(data.vatNumber);
    if (!result.valid || vat.vatNumber) return redo({ ...(result.errors || {}), ...vat });
    try {
      await Clients.update(uid(req), client._id, result.data);
      req.flash("success", "Client updated successfully.");
      return res.redirect(`/clients/${client._id}`);
    } catch (e) {
      if (emailTaken(e)) return redo({ email: "A client with this email already exists." });
      return fail(req, res, `/clients/${client._id}/edit`, e, "Something went wrong while updating the client.");
    }
  },

  async delete(req, res) {
    try {
      await Clients.remove(uid(req), req.params.id);
      req.flash("success", "Client deleted.");
    } catch (e) {
      req.flash("error", e.code === "23503" ? "This client still has invoices. Delete those invoices first." : "Couldn't delete the client.");
    }
    return res.redirect("/clients");
  }
};

export default ClientController;
