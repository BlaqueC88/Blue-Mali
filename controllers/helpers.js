export const uid = (req) => req.session.userId;

export const page = (req, res, view, title, locals = {}, status = 200) =>
  res.status(status).render(view, {
    layout: "layouts/app", title: `${title} | Blue Mali`, user: req.user, errors: {}, data: {}, ...locals
  });

export const notFound = (res) => res.status(404).render("404", { message: "Sorry, we couldn't find that." });

export const fail = (req, res, back, error, message) => {
  console.error(message, error);
  req.flash("error", message);
  return res.redirect(back);
};

// The site's public address (used for PayFast return and notify links).
export const baseUrl = (req) => process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
