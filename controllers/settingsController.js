import { Settings } from "../db/store.js";
import { page, fail, uid } from "./helpers.js";

export const THEMES = ["light", "dark", "system"];
export const ACCENTS = ["blue", "indigo", "teal", "green", "violet"];

const text = (v, max) => String(v ?? "").trim().slice(0, max);

const SettingsController = {
  page: (req, res) => page(req, res, "settings/index", "Settings", { settings: req.settings, themes: THEMES, accents: ACCENTS }),

  async save(req, res) {
    const b = req.body;
    const values = {
      businessName: text(b.businessName, 120), address: text(b.address, 400), vatNumber: text(b.vatNumber, 30).replace(/\s+/g, ""), bankDetails: text(b.bankDetails, 400),
      invoicePrefix: text(b.invoicePrefix, 6).toUpperCase(), defaultDueDays: Number(b.defaultDueDays), defaultTaxRate: Number(b.defaultTaxRate),
      theme: b.theme, accent: b.accent
    };
    const pf = { merchantId: text(b.pfMerchantId, 12), merchantKey: text(b.pfMerchantKey, 40), passphrase: text(b.pfPassphrase, 100), sandbox: b.pfSandbox === "on", clear: b.pfClear === "on" };
    const errors = {};
    if (values.vatNumber && !/^4\d{9}$/.test(values.vatNumber)) errors.vatNumber = "A South African VAT number has 10 digits and starts with 4.";
    if (pf.merchantId && !/^\d{1,12}$/.test(pf.merchantId)) errors.pfMerchantId = "The merchant ID is numbers only.";
    if (!/^[A-Z0-9]{1,6}$/.test(values.invoicePrefix)) errors.invoicePrefix = "Use 1 to 6 letters or numbers.";
    if (!Number.isInteger(values.defaultDueDays) || values.defaultDueDays < 0 || values.defaultDueDays > 365) errors.defaultDueDays = "Enter a whole number from 0 to 365.";
    if (!(values.defaultTaxRate >= 0 && values.defaultTaxRate <= 100)) errors.defaultTaxRate = "Tax must be between 0 and 100.";
    if (!THEMES.includes(values.theme)) errors.theme = "Choose a theme.";
    if (!ACCENTS.includes(values.accent)) errors.accent = "Choose an accent colour.";

    if (Object.keys(errors).length) {
      return page(req, res, "settings/index", "Settings", { settings: { ...values, payfastMerchantId: pf.merchantId, payfastSandbox: pf.sandbox, payfastReady: req.settings.payfastReady }, errors, themes: THEMES, accents: ACCENTS }, 400);
    }
    try {
      await Settings.save(uid(req), values);
      await Settings.savePayfast(uid(req), pf);
      req.flash("success", "Settings saved.");
      return res.redirect("/settings");
    } catch (e) {
      return fail(req, res, "/settings", e, "Something went wrong while saving your settings.");
    }
  }
};

export default SettingsController;
