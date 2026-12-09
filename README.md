# Blue Mali

Simple invoicing for freelancers and small businesses in South Africa. *Mali* means money in Zulu.

**Stack:** Node.js, Express 5, EJS, Tailwind CSS 4, PostgreSQL (sessions stored in Postgres too).

**Features so far:** sign up / log in, clients, invoices with line items and tax, payment status
(Pending invoices past their due date show as Overdue automatically), Paid invoices locked until reopened,
client picker with inline "add client" on the invoice form, settings (business details, invoice defaults),
light/dark theme with accent colours, dashboard with charts.

## Run it (Termux)

```bash
~/start-postgres.sh                 # start Postgres
createdb blue_mali                  # once (use the same DB user as your other projects)
cp .env.example .env                # then fill in DB_USER, DB_PASSWORD and SESSION_SECRET
npm install
npm run db:setup                    # creates the tables
npm run build:css                   # builds public/css/output.css
npm run dev                         # http://localhost:8080
```

## Layout

- `db/` connection, `schema.sql`, and `store.js` (all SQL)
- `controllers/`, `routes/`, `middleware/` request handling, CSRF, auth
- `models/`, `schemas/`, `core/` my own validation and sanitising pipeline
- `views/` EJS pages
- `docs/learning-notes/` notes from learning the backend

Money is stored as whole cents, never decimals.
