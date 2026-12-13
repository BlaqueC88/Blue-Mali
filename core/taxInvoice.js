// Checks an invoice against SARS's VAT invoice checklist (amounts include VAT).
// Over R5,000 a full tax invoice is required (buyer's details too). Up to R5,000 an abridged one is enough.
// R50 or less needs no tax invoice at all. This is a checklist, not tax advice.
export const FULL_INVOICE_ABOVE = 5000;
export const NO_INVOICE_AT_OR_BELOW = 50;

export function checkTaxInvoice({ invoice, client, business }) {
  if (!business.vatNumber && !(invoice.taxRate > 0)) return null; // not a VAT invoice, nothing to check

  const full = invoice.total > FULL_INVOICE_ABOVE;
  const items = [];
  const add = (ok, okText, fixText, href, state = "warn") => items.push({ state: ok ? "ok" : state, text: ok ? okText : fixText, href: ok ? "" : href });

  add(Boolean(business.vatNumber), "Your VAT number is on the invoice", "Add your VAT number in Settings (needed when you charge VAT)", "/settings");
  add(Boolean(business.address), "Your address is on the invoice", "Add your business address in Settings", "/settings");
  add(Boolean(business.businessName), "Your business name is on the invoice", "Add your business name in Settings (your account name is used for now)", "/settings");
  if (full) {
    add(Boolean(client?.address), "Your client's address is on the invoice", "Add your client's address (needed over R5,000)", `/clients/${invoice.clientId}/edit`);
    add(Boolean(client?.vatNumber), "Your client's VAT number is on the invoice", "If your client is VAT registered, add their VAT number", `/clients/${invoice.clientId}/edit`, "info");
  }
  return { full, tiny: invoice.total <= NO_INVOICE_AT_OR_BELOW, items, complete: items.every((i) => i.state !== "warn") };
}
