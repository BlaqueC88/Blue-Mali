import crypto from "node:crypto";

// One random token per session. Every POST must send it back as _csrf
// (views/partials/head.ejs adds it to each form automatically).
export default function csrf(req, res, next) {
  // Public pay pages and PayFast's server callback have no logged-in session or form token.
  if (req.path.startsWith("/pay/") || req.path.startsWith("/payfast/")) return next();

  req.session.csrf ||= crypto.randomBytes(24).toString("hex");
  res.locals.csrfToken = req.session.csrf;

  if (req.method === "POST") {
    const sent = Buffer.from(String(req.body?._csrf ?? req.get("x-csrf-token") ?? ""));
    const real = Buffer.from(req.session.csrf);
    if (sent.length !== real.length || !crypto.timingSafeEqual(sent, real)) {
      return res.status(403).render("404", { message: "Your session expired. Go back, refresh the page and try again." });
    }
  }
  next();
}
