import { Router } from "express";
import requireAuth from "../middleware/requireAuth.js";
import Auth from "../controllers/authController.js";
import Dashboard from "../controllers/dashboardController.js";
import Invoices from "../controllers/invoiceController.js";
import Clients from "../controllers/clientController.js";
import Payments from "../controllers/paymentController.js";
import Reports from "../controllers/reportController.js";
import Pay from "../controllers/payController.js";
import Settings from "../controllers/settingsController.js";

const r = Router();

/* Public */
r.get("/", (req, res) => res.render("index", { title: "Blue Mali" }));
r.get("/auth/signup", Auth.signupPage);
r.post("/auth/signup", Auth.signup);
r.get("/auth/login", Auth.loginPage);
r.post("/auth/login", Auth.login);
r.post("/auth/logout", Auth.logout);

/* Public: client pay page and PayFast notification */
r.get("/pay/:token", Pay.page);
r.get("/pay/:token/thanks", Pay.thanks);
r.post("/payfast/itn", Pay.itn);

/* Everything below needs a logged-in user */
r.use(requireAuth);

r.get("/dashboard", Dashboard.index);

r.get("/invoices", Invoices.index);
r.get("/invoices/create", Invoices.createPage); // keep before /:id
r.post("/invoices/create", Invoices.create);
r.get("/invoices/:id/edit", Invoices.editPage);
r.post("/invoices/:id/edit", Invoices.update);
r.post("/invoices/:id/payments", Payments.add);
r.post("/invoices/:id/payments/:paymentId/delete", Payments.remove);
r.post("/invoices/:id/pay-in-full", Payments.payInFull);
r.get("/invoices/:id/print", Invoices.print);
r.post("/invoices/:id/pay-link", Invoices.payLink);
r.post("/invoices/:id/delete", Invoices.delete);
r.get("/invoices/:id", Invoices.show);

r.get("/clients", Clients.index);
r.get("/clients/create", Clients.createPage); // keep before /:id
r.post("/clients/create", Clients.create);
r.post("/clients/quick", Clients.quickCreate); // JSON, used by the invoice form
r.get("/clients/:id/edit", Clients.editPage);
r.post("/clients/:id/edit", Clients.update);
r.post("/clients/:id/delete", Clients.delete);
r.get("/clients/:id", Clients.show);

r.get("/reports", Reports.page);
r.get("/reports/export.csv", Reports.exportCsv);

r.get("/settings", Settings.page);
r.post("/settings", Settings.save);

export default r;
