import express from "express";
import morgan from "morgan";
import helmet from "helmet";
import session from "express-session";
import flash from "connect-flash";
import connectPg from "connect-pg-simple";
import expressLayouts from "express-ejs-layouts";
import path from "node:path";
import { pool } from "./db/pool.js";
import csrf from "./middleware/csrf.js";
import routes from "./routes/index.js";

const { SESSION_SECRET, NODE_ENV, PORT = 8080 } = process.env;
if (!SESSION_SECRET) throw new Error("SESSION_SECRET is missing. Copy .env.example to .env and set it.");

const prod = NODE_ENV === "production";
const root = import.meta.dirname;
const app = express();
if (prod) app.set("trust proxy", 1);

// CSP is off for now because the pages use inline scripts; it comes back once they move to files.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan(prod ? "combined" : "dev"));

app.set("views", path.join(root, "views"));
app.set("view engine", "ejs");
app.use(expressLayouts);
app.set("layout", false); // protected pages ask for layouts/app themselves

// Locally Express serves /public. On Vercel the CDN serves it and this line is ignored.
app.use(express.static(path.join(root, "public")));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const PgStore = connectPg(session);
app.use(
  session({
    store: new PgStore({ pool, createTableIfMissing: true }),
    name: "bluemali.sid",
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, secure: prod, sameSite: "lax", maxAge: 7 * 24 * 60 * 60 * 1000 }
  })
);

app.use(flash());
app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  next();
});
app.use((req, res, next) => {
  res.locals.currentPath = req.path; // lets the menu highlight the current page
  next();
});
app.use(csrf);

app.use(routes);

app.use((req, res) => res.status(404).render("404", { message: "Sorry, Page Not Found!" }));
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).render("404", { message: "Something went wrong on our side. Please try again." });
});

// Vercel runs the exported app itself; locally we start the server.
export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, (err) => {
    // Express 5 hands startup errors to this callback instead of throwing.
    if (err) {
      console.error(err.code === "EADDRINUSE" ? `Port ${PORT} is already in use. Stop the other app or change PORT in .env.` : err);
      process.exit(1);
    }
    console.log(`Blue Mali running on http://localhost:${PORT}`);
  });
}
