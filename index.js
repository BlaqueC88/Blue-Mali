import express from "express";
import morgan from "morgan";
import helmet from "helmet";
import session from "express-session";
import flash from "connect-flash";
import connectPg from "connect-pg-simple";
import expressLayouts from "express-ejs-layouts";
import path from "node:path";
import { existsSync } from "node:fs";
import { pool } from "./db/pool.js";
import csrf from "./middleware/csrf.js";
import routes from "./routes/index.js";

const { SESSION_SECRET, NODE_ENV, PORT = 8080 } = process.env;
if (!SESSION_SECRET) throw new Error("SESSION_SECRET is missing. Copy .env.example to .env and set it.");

const prod = NODE_ENV === "production";
const app = express();
if (prod) app.set("trust proxy", 1);

// CSP is off for now because the pages use inline scripts; it comes back once they move to files.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan(prod ? "combined" : "dev"));

app.set("views", "./views");
app.set("view engine", "ejs");
app.use(expressLayouts);
app.set("layout", false); // protected pages ask for layouts/app themselves

app.use(express.static("./public"));

// Chart.js is served from node_modules, so charts work without data or WiFi.
const chartFile = ["chart.umd.min.js", "chart.umd.js"].map((f) => path.resolve("node_modules/chart.js/dist", f)).find(existsSync);
app.get("/vendor/chart.js", (req, res) => (chartFile ? res.sendFile(chartFile) : res.sendStatus(404)));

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
app.use(csrf);

app.use(routes);

app.use((req, res) => res.status(404).render("404", { message: "Sorry, Page Not Found!" }));
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).render("404", { message: "Something went wrong on our side. Please try again." });
});

app.listen(PORT, (err) => {
  // Express 5 hands startup errors to this callback instead of throwing.
  if (err) {
    console.error(err.code === "EADDRINUSE" ? `Port ${PORT} is already in use. Stop the other app or change PORT in .env.` : err);
    process.exit(1);
  }
  console.log(`Blue Mali running on http://localhost:${PORT}`);
});
