-- =============================================================================
-- Products, stock, documents and payments, with every business kept separate.
--
-- A document is a quote, proforma, invoice, delivery note or credit note. A till
-- sale is an invoice paid on the spot. Only invoices and credit notes move stock.
--
-- Each row belongs to one business (org_id), filled in from the signed-in user,
-- so the app never sends it. Documents, payments and stock only change through the
-- functions at the end, which keep numbers, totals, stock and debts consistent.
-- =============================================================================

-- 1. Businesses ---------------------------------------------------------------
CREATE TABLE crm.orgs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'XOF',
  phone TEXT,
  address TEXT,
  tax_id TEXT,
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate < 100),
  receipt_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE crm.orgs ENABLE ROW LEVEL SECURITY;

INSERT INTO crm.orgs (name) VALUES ('TECAA');

ALTER TABLE crm.members ADD COLUMN org_id UUID REFERENCES crm.orgs (id) ON DELETE CASCADE;
UPDATE crm.members SET org_id = (SELECT id FROM crm.orgs LIMIT 1);
ALTER TABLE crm.members ALTER COLUMN org_id SET NOT NULL;

CREATE FUNCTION crm.my_org()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT m.org_id FROM crm.members m WHERE m.user_id = auth.uid() $$;

CREATE FUNCTION crm.is_colleague(uid UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM crm.members m WHERE m.user_id = uid AND m.org_id = crm.my_org()) $$;

REVOKE ALL ON FUNCTION crm.my_org(), crm.is_colleague(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crm.my_org(), crm.is_colleague(UUID) TO authenticated, service_role;

-- 2. Give existing CRM tables an owner business --------------------------------
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['companies','contacts','pipeline_stages','deals','activities','tasks'] LOOP
    EXECUTE format('ALTER TABLE crm.%I ADD COLUMN org_id UUID REFERENCES crm.orgs (id) ON DELETE CASCADE', t);
    EXECUTE format('UPDATE crm.%I SET org_id = (SELECT id FROM crm.orgs LIMIT 1)', t);
    EXECUTE format('ALTER TABLE crm.%I ALTER COLUMN org_id SET NOT NULL, ALTER COLUMN org_id SET DEFAULT crm.my_org()', t);
    EXECUTE format('CREATE INDEX ON crm.%I (org_id)', t);
    EXECUTE format('DROP POLICY members_only ON crm.%I', t);
    EXECUTE format(
      'CREATE POLICY own_org ON crm.%I FOR ALL TO authenticated USING (org_id = (SELECT crm.my_org())) WITH CHECK (org_id = (SELECT crm.my_org()))', t);
  END LOOP;
END $$;

-- Two businesses can have the same customer.
ALTER TABLE crm.contacts DROP CONSTRAINT IF EXISTS contacts_email_key;
CREATE UNIQUE INDEX contacts_org_email ON crm.contacts (org_id, email);

DROP POLICY members_read ON crm.profiles;
CREATE POLICY colleagues_read ON crm.profiles FOR SELECT TO authenticated USING (crm.is_colleague(id));
DROP FUNCTION crm.is_member(UUID);

CREATE POLICY own_org_read ON crm.orgs FOR SELECT TO authenticated USING (id = (SELECT crm.my_org()));
CREATE POLICY own_org_update ON crm.orgs FOR UPDATE TO authenticated
  USING (id = (SELECT crm.my_org())) WITH CHECK (id = (SELECT crm.my_org()));
GRANT SELECT ON crm.orgs TO authenticated;
GRANT UPDATE (name, currency, phone, address, tax_id, tax_rate, receipt_note) ON crm.orgs TO authenticated;

-- 3. Shop tables ---------------------------------------------------------------
CREATE TABLE crm.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL DEFAULT crm.my_org() REFERENCES crm.orgs (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT,
  barcode TEXT,
  price NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  cost NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  stock NUMERIC(14, 3) NOT NULL DEFAULT 0,
  low_stock NUMERIC(14, 3) NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ON crm.products (org_id, name);
CREATE UNIQUE INDEX products_org_barcode ON crm.products (org_id, barcode);

CREATE TABLE crm.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('quote', 'proforma', 'invoice', 'delivery_note', 'credit_note')),
  year INTEGER NOT NULL,
  number INTEGER NOT NULL,
  source_id UUID REFERENCES crm.documents (id) ON DELETE SET NULL,
  deal_id UUID REFERENCES crm.deals (id) ON DELETE SET NULL,
  contact_id UUID REFERENCES crm.contacts (id) ON DELETE SET NULL,
  company_id UUID REFERENCES crm.companies (id) ON DELETE SET NULL,
  -- Written once, so an old document doesn't change when the customer's record does.
  customer_name TEXT,
  due_date DATE,
  notes TEXT,
  discount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  total NUMERIC(14, 2) NOT NULL CHECK (total >= 0),
  paid NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (paid >= 0 AND paid <= total),
  owed NUMERIC(14, 2) GENERATED ALWAYS AS (CASE WHEN type = 'invoice' AND status = 'issued' THEN total - paid ELSE 0 END) STORED,
  -- issued, then: invoiced (a quote or proforma that became an invoice) or cancelled (an invoice with a credit note)
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'invoiced', 'cancelled')),
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, type, year, number)
);
CREATE INDEX ON crm.documents (org_id, created_at DESC);
CREATE INDEX ON crm.documents (contact_id);
CREATE INDEX ON crm.documents (company_id);

CREATE TABLE crm.document_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES crm.documents (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  product_id UUID REFERENCES crm.products (id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity NUMERIC(14, 3) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  unit_cost NUMERIC(14, 2) NOT NULL DEFAULT 0
);
CREATE INDEX ON crm.document_items (document_id);
CREATE INDEX ON crm.document_items (product_id);

CREATE TABLE crm.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES crm.documents (id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash', 'orange_money', 'moov_money', 'wave', 'card', 'transfer')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ON crm.payments (document_id);

CREATE TABLE crm.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES crm.products (id) ON DELETE CASCADE,
  document_id UUID REFERENCES crm.documents (id) ON DELETE SET NULL,
  change NUMERIC(14, 3) NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('sale', 'refund', 'restock', 'correction')),
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ON crm.stock_movements (product_id, created_at DESC);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['products','documents','document_items','payments','stock_movements'] LOOP
    EXECUTE format('ALTER TABLE crm.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY own_org ON crm.%I FOR ALL TO authenticated USING (org_id = (SELECT crm.my_org())) WITH CHECK (org_id = (SELECT crm.my_org()))', t);
    EXECUTE format('GRANT SELECT ON crm.%I TO authenticated', t);
  END LOOP;
END $$;
-- Stock is left out on purpose: it changes only through documents and adjust_stock().
GRANT INSERT (name, category, barcode, price, cost, low_stock), DELETE ON crm.products TO authenticated;
GRANT UPDATE (name, category, barcode, price, cost, low_stock, updated_at) ON crm.products TO authenticated;

-- 4. The only ways to change documents and stock--------------------------------
CREATE FUNCTION crm.require_org()
RETURNS UUID LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE org UUID := crm.my_org();
BEGIN
  IF org IS NULL THEN RAISE EXCEPTION 'No access to this shop'; END IF;
  RETURN org;
END $$;

CREATE FUNCTION crm.adjust_stock(p_product UUID, p_change NUMERIC, p_reason TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE org UUID := crm.require_org();
BEGIN
  IF p_reason NOT IN ('restock', 'correction') OR COALESCE(p_change, 0) = 0 THEN
    RAISE EXCEPTION 'Invalid stock change';
  END IF;
  UPDATE crm.products SET stock = stock + p_change, updated_at = NOW() WHERE id = p_product AND org_id = org;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
  INSERT INTO crm.stock_movements (org_id, product_id, change, reason, created_by)
  VALUES (org, p_product, p_change, p_reason, auth.uid());
END $$;

-- p_items: [{"product_id": "..." or null, "name": "...", "quantity": 2, "unit_price": 500}, ...]
-- p_source: the quote or proforma being invoiced, or the document being copied.
CREATE FUNCTION crm.create_document(
  p_type TEXT, p_items JSONB, p_contact UUID DEFAULT NULL, p_company UUID DEFAULT NULL, p_discount NUMERIC DEFAULT 0,
  p_paid NUMERIC DEFAULT 0, p_method TEXT DEFAULT NULL, p_due_date DATE DEFAULT NULL, p_notes TEXT DEFAULT NULL,
  p_source UUID DEFAULT NULL, p_deal UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org crm.orgs;
  doc UUID := gen_random_uuid();
  item RECORD;
  product crm.products;
  customer TEXT;
  this_year INTEGER := EXTRACT(YEAR FROM NOW());
  doc_total NUMERIC;
  paid_now NUMERIC := COALESCE(p_paid, 0);
BEGIN
  -- Locking the business row hands out numbers one at a time, without gaps.
  SELECT * INTO org FROM crm.orgs o WHERE o.id = crm.require_org() FOR UPDATE;

  IF p_type NOT IN ('quote', 'proforma', 'invoice', 'delivery_note') THEN RAISE EXCEPTION 'Unknown document type'; END IF;
  IF p_contact IS NOT NULL THEN
    SELECT TRIM(c.first_name || ' ' || c.last_name) INTO customer FROM crm.contacts c WHERE c.id = p_contact AND c.org_id = org.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
  END IF;
  IF p_company IS NOT NULL THEN
    SELECT CONCAT_WS(', ', c.name, customer) INTO customer FROM crm.companies c WHERE c.id = p_company AND c.org_id = org.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
  END IF;
  IF p_deal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM crm.deals d WHERE d.id = p_deal AND d.org_id = org.id) THEN
    RAISE EXCEPTION 'Lead not found';
  END IF;
  IF p_source IS NOT NULL AND NOT EXISTS (SELECT 1 FROM crm.documents d WHERE d.id = p_source AND d.org_id = org.id) THEN
    RAISE EXCEPTION 'Document not found';
  END IF;

  SELECT SUM(ROUND(i.quantity * i.unit_price, 2)) - COALESCE(p_discount, 0) INTO doc_total
  FROM jsonb_to_recordset(p_items) AS i (quantity NUMERIC, unit_price NUMERIC);
  IF doc_total IS NULL THEN RAISE EXCEPTION 'The document is empty'; END IF;
  IF doc_total < 0 THEN RAISE EXCEPTION 'The discount is larger than the total'; END IF;
  IF p_type <> 'invoice' AND paid_now <> 0 THEN RAISE EXCEPTION 'Only invoices can be paid'; END IF;
  IF paid_now < 0 OR paid_now > doc_total THEN RAISE EXCEPTION 'Invalid amount paid'; END IF;
  IF customer IS NULL AND (p_type <> 'invoice' OR paid_now < doc_total) THEN RAISE EXCEPTION 'Choose a customer'; END IF;

  INSERT INTO crm.documents (id, org_id, type, year, number, source_id, deal_id, contact_id, company_id, customer_name,
    due_date, notes, discount, tax_rate, total, paid, created_by)
  SELECT doc, org.id, p_type, this_year, COALESCE(MAX(d.number), 0) + 1, p_source, p_deal, p_contact, p_company, customer,
    p_due_date, NULLIF(TRIM(p_notes), ''), COALESCE(p_discount, 0), org.tax_rate, doc_total, paid_now, auth.uid()
  FROM crm.documents d WHERE d.org_id = org.id AND d.type = p_type AND d.year = this_year;

  FOR item IN
    SELECT i.* FROM ROWS FROM (jsonb_to_recordset(p_items) AS (product_id UUID, name TEXT, quantity NUMERIC, unit_price NUMERIC))
      WITH ORDINALITY AS i (product_id, name, quantity, unit_price, position)
  LOOP
    product := NULL;
    IF item.product_id IS NOT NULL THEN
      SELECT * INTO product FROM crm.products p WHERE p.id = item.product_id AND p.org_id = org.id;
      IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
    END IF;
    INSERT INTO crm.document_items (org_id, document_id, position, product_id, name, quantity, unit_price, unit_cost)
    VALUES (org.id, doc, item.position, product.id, COALESCE(NULLIF(TRIM(item.name), ''), product.name), item.quantity,
      item.unit_price, COALESCE(product.cost, 0));
    IF p_type = 'invoice' AND product.id IS NOT NULL THEN
      UPDATE crm.products SET stock = stock - item.quantity, updated_at = NOW() WHERE id = product.id;
      INSERT INTO crm.stock_movements (org_id, product_id, document_id, change, reason, created_by)
      VALUES (org.id, product.id, doc, -item.quantity, 'sale', auth.uid());
    END IF;
  END LOOP;

  IF paid_now > 0 THEN
    INSERT INTO crm.payments (org_id, document_id, method, amount, created_by)
    VALUES (org.id, doc, p_method, paid_now, auth.uid());
  END IF;
  IF p_type = 'invoice' AND p_source IS NOT NULL THEN
    UPDATE crm.documents SET status = 'invoiced'
    WHERE id = p_source AND type IN ('quote', 'proforma') AND status = 'issued';
    IF NOT FOUND AND EXISTS (SELECT 1 FROM crm.documents WHERE id = p_source AND type IN ('quote', 'proforma')) THEN
      RAISE EXCEPTION 'This document was already invoiced';
    END IF;
  END IF;
  RETURN doc;
END $$;

CREATE FUNCTION crm.add_payment(p_document UUID, p_method TEXT, p_amount NUMERIC)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE org UUID := crm.require_org();
BEGIN
  UPDATE crm.documents SET paid = paid + p_amount
  WHERE id = p_document AND org_id = org AND p_amount > 0 AND p_amount <= owed;
  IF NOT FOUND THEN RAISE EXCEPTION 'This payment is more than what is owed'; END IF;
  INSERT INTO crm.payments (org_id, document_id, method, amount, created_by)
  VALUES (org, p_document, p_method, p_amount, auth.uid());
END $$;

-- Fixes a payment recorded under the wrong method.
CREATE FUNCTION crm.change_payment_method(p_payment UUID, p_method TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE org UUID := crm.require_org();
BEGIN
  UPDATE crm.payments SET method = p_method WHERE id = p_payment AND org_id = org;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
END $$;

-- An issued invoice is never edited or deleted: a credit note cancels it and returns the stock.
CREATE FUNCTION crm.cancel_invoice(p_document UUID, p_reason TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org UUID := crm.require_org();
  invoice crm.documents;
  credit UUID := gen_random_uuid();
  this_year INTEGER := EXTRACT(YEAR FROM NOW());
  item RECORD;
BEGIN
  PERFORM 1 FROM crm.orgs o WHERE o.id = org FOR UPDATE;
  UPDATE crm.documents SET status = 'cancelled'
  WHERE id = p_document AND org_id = org AND type = 'invoice' AND status = 'issued' RETURNING * INTO invoice;
  IF NOT FOUND THEN RAISE EXCEPTION 'This invoice is already cancelled'; END IF;

  INSERT INTO crm.documents (id, org_id, type, year, number, source_id, contact_id, company_id, customer_name, notes,
    discount, tax_rate, total, created_by)
  SELECT credit, org, 'credit_note', this_year, COALESCE(MAX(d.number), 0) + 1, invoice.id, invoice.contact_id,
    invoice.company_id, invoice.customer_name, NULLIF(TRIM(p_reason), ''), invoice.discount, invoice.tax_rate, invoice.total, auth.uid()
  FROM crm.documents d WHERE d.org_id = org AND d.type = 'credit_note' AND d.year = this_year;

  FOR item IN SELECT * FROM crm.document_items i WHERE i.document_id = invoice.id ORDER BY i.position LOOP
    INSERT INTO crm.document_items (org_id, document_id, position, product_id, name, quantity, unit_price, unit_cost)
    VALUES (org, credit, item.position, item.product_id, item.name, item.quantity, item.unit_price, item.unit_cost);
    IF item.product_id IS NOT NULL THEN
      UPDATE crm.products SET stock = stock + item.quantity, updated_at = NOW() WHERE id = item.product_id;
      INSERT INTO crm.stock_movements (org_id, product_id, document_id, change, reason, created_by)
      VALUES (org, item.product_id, credit, item.quantity, 'refund', auth.uid());
    END IF;
  END LOOP;
  RETURN credit;
END $$;

-- Totals for the dashboard, added up here so they stay right however many sales there are.
CREATE FUNCTION crm.shop_summary(p_days INTEGER, p_timezone TEXT)
RETURNS JSONB LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH days AS (
    SELECT d::DATE AS day FROM generate_series(
      (NOW() AT TIME ZONE p_timezone)::DATE - (LEAST(p_days, 366) - 1), (NOW() AT TIME ZONE p_timezone)::DATE, INTERVAL '1 day') d
  ), recent AS (
    SELECT s.id, s.total, (s.created_at AT TIME ZONE p_timezone)::DATE AS day
    FROM crm.documents s
    WHERE s.type = 'invoice' AND s.status = 'issued' AND s.created_at >= (SELECT MIN(day) FROM days)::TIMESTAMP AT TIME ZONE p_timezone
  ), costs AS (
    SELECT i.document_id, SUM(i.quantity * i.unit_cost) AS cost
    FROM crm.document_items i JOIN recent r ON r.id = i.document_id GROUP BY i.document_id
  )
  SELECT jsonb_build_object(
    'days', (SELECT jsonb_agg(x ORDER BY x.day) FROM (
      SELECT d.day, COALESCE(SUM(r.total), 0) AS total, COUNT(r.id) AS sales, COALESCE(SUM(r.total - COALESCE(c.cost, 0)), 0) AS profit
      FROM days d LEFT JOIN recent r ON r.day = d.day LEFT JOIN costs c ON c.document_id = r.id GROUP BY d.day) x),
    'owed', (SELECT COALESCE(SUM(s.owed), 0) FROM crm.documents s WHERE s.owed > 0),
    'unpaid', (SELECT COUNT(*) FROM crm.documents s WHERE s.owed > 0),
    'low_stock', (SELECT COUNT(*) FROM crm.products p WHERE p.stock <= p.low_stock),
    'top', (SELECT COALESCE(jsonb_agg(x), '[]') FROM (
      SELECT i.name, SUM(i.quantity) AS quantity, SUM(i.quantity * i.unit_price) AS total
      FROM crm.document_items i JOIN recent r ON r.id = i.document_id GROUP BY i.name ORDER BY 3 DESC LIMIT 5) x)
  )
$$;

REVOKE ALL ON FUNCTION crm.shop_summary(INTEGER, TEXT), crm.require_org(), crm.adjust_stock(UUID, NUMERIC, TEXT),
  crm.create_document(TEXT, JSONB, UUID, UUID, NUMERIC, NUMERIC, TEXT, DATE, TEXT, UUID, UUID), crm.add_payment(UUID, TEXT, NUMERIC),
  crm.change_payment_method(UUID, TEXT), crm.cancel_invoice(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crm.shop_summary(INTEGER, TEXT), crm.adjust_stock(UUID, NUMERIC, TEXT),
  crm.create_document(TEXT, JSONB, UUID, UUID, NUMERIC, NUMERIC, TEXT, DATE, TEXT, UUID, UUID), crm.add_payment(UUID, TEXT, NUMERIC),
  crm.change_payment_method(UUID, TEXT), crm.cancel_invoice(UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
