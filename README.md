# Blue Mali

**Invoicing for South African freelancers and small businesses.** Create clients and invoices, add VAT, record payments, print a Tax Invoice, and let clients pay online with PayFast. *Mali* means money in Zulu.

![Node](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)

**Live demo: [https://blue-mali.vercel.app](https://blue-mali.vercel.app)**
This is a portfolio project running in PayFast's test mode. Please don't enter real client details.

<p align="center">
  <img src="docs/screenshots/landing.jpg" width="30%" alt="Landing page">
  <img src="docs/screenshots/dashboard.jpg" width="30%" alt="Dashboard with charts">
  <img src="docs/screenshots/invoice-form.jpg" width="30%" alt="Create invoice form">
</p>
<p align="center">
  <img src="docs/screenshots/invoice-detail.jpg" width="30%" alt="Invoice with payments">
  <img src="docs/screenshots/invoice-print.jpg" width="30%" alt="Printable tax invoice">
  <img src="docs/screenshots/settings-dark.jpg" width="30%" alt="Settings in dark mode">
</p>

## Why I built it

I wanted a real project with a real backend: money, data that has to stay correct, and users who must never see each other's records. Invoicing is a good fit because every small detail matters, such as rounding, numbering, VAT and what happens when a payment is removed.

## What it does

- **Accounts:** sign up and log in, with sessions stored in PostgreSQL.
- **Clients:** add, edit and search them. A client with invoices can't be deleted.
- **Invoices:** line items, VAT, and automatic numbering per user (`INV-001`, or your own prefix). An unpaid invoice past its due date shows as **Overdue** by itself.
- **Payments:** record part-payments with a date and method. When the balance reaches zero the invoice becomes **Paid** and locks. Removing a payment reopens it.
- **Tax Invoice:** a clean printable page (save it as PDF) laid out around SARS's VAT invoice checklist: your details and VAT number, your client's address and VAT number, serial number, date, VAT and totals. A built-in check flags anything missing, depending on whether the invoice is over R5,000.
- **Online payments:** share a private link and the client pays through **PayFast**. Payments are confirmed server-to-server before they are recorded.
- **Settings:** business details, invoice defaults, light/dark/system theme and five accent colours.
- **Reports:** revenue and VAT by month, payments received, unpaid invoices by age, top clients and a CSV export for your accountant.
- **Dashboard:** totals, outstanding balances, invoice status breakdown and revenue over time.
- **Search and filters** on invoices and clients.

## How it is built

| Area | Choice |
| --- | --- |
| Server | Node.js, Express 5, EJS templates |
| Database | PostgreSQL (Neon in production), plain SQL through `pg` |
| Styling | Tailwind CSS 4 with a small design system (CSS variables for theme and accent) |
| Payments | PayFast custom integration (signed payment form + ITN verification) |
| Hosting | Vercel (the app) and Neon (the database) |

**Decisions I'm proud of**

- **Money is stored as whole cents.** Totals are calculated in integers, so they never drift by a cent.
- **Invoice numbers can't collide.** Creating an invoice runs in a transaction with a per-user advisory lock.
- **The database enforces the rules too.** Foreign keys, `CHECK` constraints and unique indexes back up the application checks.
- **Security basics are covered.** CSRF tokens, `helmet` headers, parameterised queries, bcrypt, a fresh session on login, and every query is scoped to the logged-in user.
- **PayFast is verified properly.** The notification handler checks the signature, merchant ID, amount and status, then asks PayFast to confirm the notification. A repeated notification is ignored, because each PayFast reference is stored once.
- **Secrets are encrypted at rest.** Each user's PayFast key and passphrase are encrypted with AES-256-GCM before they reach the database.
- **My own validation layer.** Input goes through a small sanitise-then-validate pipeline (`core/`, `schemas/`, `models/`) that I wrote while learning backend development.

## Run it locally

You need Node 24 and PostgreSQL.

```bash
git clone https://github.com/BlaqueC88/Blue-Mali.git
cd Blue-Mali
npm install
cp .env.example .env        # set the database details and SESSION_SECRET
npm run db:setup            # creates the tables
npm run vendor              # copies Chart.js into public/
npm run build:css           # builds the stylesheet
npm run dev                 # http://localhost:8080
```

## Try online payments (PayFast sandbox)

1. Create a free account at [sandbox.payfast.co.za](https://sandbox.payfast.co.za) and copy its merchant ID, merchant key and passphrase.
2. In **Settings → Online payments**, save them with *Test mode* ticked.
3. Create an invoice for a client, open it and choose **Create payment link**.
4. Open the link, pay with the sandbox buyer account, and the payment appears on the invoice a moment later.

PayFast must be able to reach the app, so notifications only arrive on the deployed site and not on `localhost`.

## Deploy

1. `npm run build:css` and `npm run vendor`, then commit `public/css/output.css` and `public/vendor/chart.js`.
2. Create a Neon project and run `DATABASE_URL='postgresql://...' npm run db:setup`.
3. Import the repo on Vercel and add `DATABASE_URL` and `SESSION_SECRET` as environment variables.

`vercel.json` includes the `views/` folder in the bundle and sets the function region (match it to your Neon region).

## Project structure

```
db/            schema.sql, setup script, store.js (all SQL)
core/          validator, sanitiser, PayFast helpers, secret encryption
models/        input preparation and validation per entity
schemas/       validation rules
controllers/   request handling
middleware/    auth and CSRF
routes/        all routes in one file
views/         EJS pages and partials
docs/          screenshots and my learning notes
```

## Roadmap

- Credit notes and voiding, because an issued tax invoice shouldn't be deleted
- Recurring invoices and emailing invoices to clients
- Plans: a free tier with limits and a paid tier with online payments, billed through PayFast subscriptions
- Automated tests and a CI pipeline
- Content Security Policy once inline scripts move into files

## What I learned

Designing the data first makes everything easier, and so does letting the database enforce the rules. I also learned how a payment gateway really works: the browser can't be trusted, so only the server-to-server confirmation counts.
