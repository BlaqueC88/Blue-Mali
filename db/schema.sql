-- Money is stored as whole cents (integers) so totals never drift.
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email));

CREATE TABLE IF NOT EXISTS clients (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_number TEXT NOT NULL,
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  company       TEXT,
  address       TEXT,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS clients_user_number_key ON clients (user_id, client_number);
CREATE UNIQUE INDEX IF NOT EXISTS clients_user_email_key  ON clients (user_id, lower(email));

CREATE TABLE IF NOT EXISTS invoices (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  seq            INTEGER NOT NULL,
  invoice_number TEXT NOT NULL,
  issue_date     DATE NOT NULL,
  due_date       DATE NOT NULL,
  status         TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Pending','Paid','Overdue')),
  tax_rate       NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate BETWEEN 0 AND 100),
  subtotal_cents BIGINT NOT NULL,
  tax_cents      BIGINT NOT NULL,
  total_cents    BIGINT NOT NULL,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, seq)
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id               SERIAL PRIMARY KEY,
  invoice_id       INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  position         INTEGER NOT NULL,
  description      TEXT NOT NULL,
  quantity         NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
  unit_price_cents BIGINT NOT NULL CHECK (unit_price_cents >= 0)
);

-- Used by the settings page (next zip).
CREATE TABLE IF NOT EXISTS settings (
  user_id          INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  business_name    TEXT,
  address          TEXT,
  vat_number       TEXT,
  bank_details     TEXT,
  invoice_prefix   TEXT NOT NULL DEFAULT 'INV',
  default_due_days INTEGER NOT NULL DEFAULT 14,
  default_tax_rate NUMERIC(5,2) NOT NULL DEFAULT 15,
  theme            TEXT NOT NULL DEFAULT 'light',
  accent           TEXT NOT NULL DEFAULT 'blue'
);

CREATE TABLE IF NOT EXISTS payments (
  id           SERIAL PRIMARY KEY,
  invoice_id   INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  paid_on      DATE NOT NULL,
  method       TEXT NOT NULL DEFAULT 'EFT',
  note         TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_invoice_idx ON payments (invoice_id);

-- Invoices already marked Paid before payments existed get one matching payment (safe to re-run).
INSERT INTO payments (invoice_id, amount_cents, paid_on, method, note)
SELECT i.id, i.total_cents, i.created_at::date, 'Other', 'Recorded when payments were introduced'
FROM invoices i
WHERE i.status = 'Paid' AND i.total_cents > 0
  AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.invoice_id = i.id);

-- Online payments (PayFast). Keys are stored encrypted by the app.
ALTER TABLE settings ADD COLUMN IF NOT EXISTS payfast_merchant_id  TEXT;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS payfast_merchant_key TEXT;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS payfast_passphrase   TEXT;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS payfast_sandbox      BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE invoices ADD COLUMN IF NOT EXISTS pay_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_pay_token_key ON invoices (pay_token) WHERE pay_token IS NOT NULL;

ALTER TABLE payments ADD COLUMN IF NOT EXISTS reference TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS payments_reference_key ON payments (reference) WHERE reference IS NOT NULL;

-- Client VAT number (SARS wants it on full tax invoices when the buyer is a VAT vendor).
ALTER TABLE clients ADD COLUMN IF NOT EXISTS vat_number TEXT;
