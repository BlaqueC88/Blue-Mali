import { Users, Settings } from "../db/store.js";

export default async function requireAuth(req, res, next) {
  if (!req.session.userId) {
    req.flash("error", "Please log in to continue.");
    return res.redirect("/auth/login");
  }
  try {
    const user = await Users.byId(req.session.userId);
    if (!user) return req.session.destroy(() => res.redirect("/auth/login"));
    req.user = { _id: user._id, name: user.name, email: user.email };
    req.settings = await Settings.get(user._id);
    res.locals.theme = req.settings.theme;
    res.locals.accent = req.settings.accent;
    next();
  } catch (error) {
    next(error);
  }
}
