import User from "../models/user.js";
import { Users } from "../db/store.js";

// New session id on every login/signup (prevents session fixation).
const signIn = (req, res, user, message) =>
  req.session.regenerate((err) => {
    if (err) return res.status(500).send("Could not start your session.");
    req.session.userId = user._id;
    req.flash("success", message);
    req.session.save(() => res.redirect("/dashboard"));
  });

const AuthController = {
  signupPage: (req, res) =>
    res.render("auth/signup", { title: "Sign Up | Blue Mali", errors: {}, data: { name: "", email: "", password: "" } }),

  async signup(req, res) {
    const { name, email, password } = req.body;
    if (String(password ?? "").length < 8) {
      req.flash("error", "Your password needs at least 8 characters.");
      return res.redirect("/auth/signup");
    }
    const result = await User.prepare({ name, email, password });
    if (!result.valid) {
      req.flash("error", Object.values(result.errors)[0] || "Please check your details.");
      return res.redirect("/auth/signup");
    }
    try {
      const user = await Users.create(result.data);
      return signIn(req, res, user, `Welcome to Blue Mali, ${user.name}!`);
    } catch (error) {
      const taken = error.code === "23505";
      if (!taken) console.error("Failed to create user:", error);
      req.flash("error", taken ? "An account with that email already exists." : "Something went wrong while creating the account.");
      return res.redirect("/auth/signup");
    }
  },

  loginPage: (req, res) => res.render("auth/login", { title: "Login | Blue Mali" }),

  async login(req, res) {
    const result = User.prepareLogin(req.body);
    if (!result.valid) {
      req.flash("error", "Please enter a valid email and password.");
      return res.redirect("/auth/login");
    }
    const user = await Users.byEmail(result.data.email);
    const ok = user && (await User.verifyPassword(result.data.password, user.password));
    if (!ok) {
      req.flash("error", "Invalid email or password.");
      return res.redirect("/auth/login");
    }
    return signIn(req, res, user, `Welcome back, ${user.name}!`);
  },

  logout: (req, res) =>
    req.session.destroy((error) => {
      if (error) console.error("Failed to destroy session:", error);
      res.clearCookie("bluemali.sid");
      res.redirect("/auth/login");
    })
};

export default AuthController;
