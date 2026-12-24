-- =============================================================================
-- References, discounts, credit limits, suppliers, deliveries, product import,
-- reports, closing the day, orders, transport notes, grouped invoices and serials.
--
-- Same rules as 0005_shop.sql: each row belongs to one business (org_id), and
-- documents, payments and stock only change through the functions below. They decide
-- every total, limit and stock change; screens only show a preview (src/lib/pricing.ts).
-- src/lib/demo/shop.ts does the same in the browser. src/lib/demo/parity.test.ts
-- runs both and compares them, so change the two together.
-- =============================================================================

-- 1. Suppliers and deliveries ---------------------------------------------------
CREATE TABLE crm.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL DEFAULT crm.my_org() REFERENCES crm.orgs (id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (TRIM(name) <> ''),
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, name),
  UNIQUE (org_id, id)
);

CREATE TABLE crm.deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  number INTEGER NOT NULL,
  supplier_id UUID REFERENCES crm.suppliers (id) ON DELETE SET NULL,
  supplier_name TEXT,
  supplier_invoice TEXT,
  total NUMERIC(14, 2) NOT NULL CHECK (total >= 0),
  paid BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, year, number)
);
CREATE INDEX ON crm.deliveries (org_id, created_at DESC);

-- 2. Products -------------------------------------------------------------------
ALTER TABLE crm.products
  ADD COLUMN reference TEXT,
  ADD COLUMN brand TEXT,
  ADD COLUMN unit TEXT,
  ADD COLUMN description TEXT,
  -- A small picture kept as text (data URL), so no file storage is needed.
  ADD COLUMN photo TEXT CHECK (LENGTH(photo) <= 100000 AND photo LIKE 'data:image/%'),
  ADD COLUMN supplier_id UUID,
  -- Each piece has its own serial number (phones, computers).
  ADD COLUMN has_serials BOOLEAN NOT NULL DEFAULT FALSE,
  -- Both columns, so a product can never point at another business's supplier.
  ADD FOREIGN KEY (org_id, supplier_id) REFERENCES crm.suppliers (org_id, id) ON DELETE SET NULL (supplier_id);
CREATE UNIQUE INDEX products_org_reference ON crm.products (org_id, reference);

-- "Riz 25 kg" gets RIZ-001, or the next free number.
CREATE FUNCTION crm.set_reference()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  prefix TEXT;
  n INTEGER := 1;
BEGIN
  NEW.reference := NULLIF(UPPER(TRIM(NEW.reference)), '');
  IF NEW.reference IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('crm.reference' || NEW.org_id, 0));
    prefix := COALESCE(NULLIF(UPPER(LEFT(regexp_replace(normalize(NEW.name, NFD), '[^A-Za-z]', '', 'g'), 3)), ''), 'PRO');
    WHILE EXISTS (SELECT 1 FROM crm.products p WHERE p.org_id = NEW.org_id AND p.reference = prefix || '-' || LPAD(n::TEXT, GREATEST(3, LENGTH(n::TEXT)), '0')) LOOP
      n := n + 1;
    END LOOP;
    NEW.reference := prefix || '-' || LPAD(n::TEXT, GREATEST(3, LENGTH(n::TEXT)), '0');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER set_reference BEFORE INSERT OR UPDATE OF reference ON crm.products
  FOR EACH ROW EXECUTE FUNCTION crm.set_reference();
UPDATE crm.products SET reference = NULL;
ALTER TABLE crm.products ALTER COLUMN reference SET NOT NULL;

GRANT INSERT (reference, brand, unit, description, photo, supplier_id, has_serials) ON crm.products TO authenticated;
GRANT UPDATE (reference, brand, unit, description, photo, supplier_id, has_serials) ON crm.products TO authenticated;

-- 3. Customers: how they pay ------------------------------------------------------
-- payment_days: NULL or 0 pays on the spot. credit_limit: NULL means no limit. usual_discount is a percentage.
ALTER TABLE crm.contacts
  ADD COLUMN payment_days INTEGER CHECK (payment_days BETWEEN 0 AND 365),
  ADD COLUMN credit_limit NUMERIC(14, 2) CHECK (credit_limit >= 0),
  ADD COLUMN usual_discount NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (usual_discount BETWEEN 0 AND 100);
ALTER TABLE crm.companies
  ADD COLUMN phone TEXT,
  ADD COLUMN payment_days INTEGER CHECK (payment_days BETWEEN 0 AND 365),
  ADD COLUMN credit_limit NUMERIC(14, 2) CHECK (credit_limit >= 0),
  ADD COLUMN usual_discount NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (usual_discount BETWEEN 0 AND 100);

-- What reaching a stage means for the lead, whatever the stage is called.
ALTER TABLE crm.pipeline_stages ADD COLUMN outcome TEXT NOT NULL DEFAULT 'open' CHECK (outcome IN ('open', 'won', 'lost'));
UPDATE crm.pipeline_stages SET outcome = CASE WHEN name ILIKE '%won%' OR name ILIKE '%gagn%' THEN 'won' ELSE 'lost' END
WHERE name ILIKE '%won%' OR name ILIKE '%gagn%' OR name ILIKE '%lost%' OR name ILIKE '%perdu%';

-- 4. Documents --------------------------------------------------------------------
ALTER TABLE crm.documents
  DROP CONSTRAINT documents_type_check,
  ADD CONSTRAINT documents_type_check CHECK (type IN
    ('quote', 'proforma', 'order', 'invoice', 'delivery_note', 'transport_note', 'credit_note')),
  -- gross is before any discount. discount stays the money taken off the total, after the discounts on lines.
  ADD COLUMN gross NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN discount_value NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN discount_unit TEXT NOT NULL DEFAULT 'amount' CHECK (discount_unit IN ('percent', 'amount')),
  ADD COLUMN deliver_to TEXT,
  ADD COLUMN vehicle TEXT,
  ADD COLUMN route TEXT,
  -- The invoice that charged for this quote, order or delivery note. Set together with status = 'invoiced'.
  ADD COLUMN invoice_id UUID REFERENCES crm.documents (id) ON DELETE SET NULL;
CREATE INDEX ON crm.documents (invoice_id);
CREATE INDEX ON crm.documents (source_id);
UPDATE crm.documents SET gross = total + discount, discount_value = discount;

ALTER TABLE crm.document_items
  ADD COLUMN reference TEXT,
  -- The product's normal price that day. unit_price is the price used.
  ADD COLUMN list_price NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN discount_value NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN discount_unit TEXT NOT NULL DEFAULT 'amount' CHECK (discount_unit IN ('percent', 'amount')),
  ADD COLUMN discount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  ADD COLUMN total NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  ADD COLUMN serials TEXT[];
UPDATE crm.document_items SET list_price = unit_price, total = ROUND(quantity * unit_price, 2);

CREATE TABLE crm.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES crm.documents (id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ON crm.reminders (document_id);

-- 5. Stock history, deliveries' lines, serial numbers -------------------------------
ALTER TABLE crm.stock_movements
  DROP CONSTRAINT stock_movements_reason_check,
  ADD CONSTRAINT stock_movements_reason_check CHECK (reason IN
    ('sale', 'refund', 'restock', 'correction', 'removal', 'count', 'delivery', 'import')),
  ADD COLUMN delivery_id UUID REFERENCES crm.deliveries (id) ON DELETE SET NULL,
  ADD COLUMN note TEXT,
  ADD COLUMN stock_after NUMERIC(14, 3);
UPDATE crm.stock_movements m SET stock_after = p.stock - COALESCE(
  (SELECT SUM(later.change) FROM crm.stock_movements later
   WHERE later.product_id = m.product_id AND (later.created_at, later.id) > (m.created_at, m.id)), 0)
FROM crm.products p WHERE p.id = m.product_id;

CREATE TABLE crm.delivery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  delivery_id UUID NOT NULL REFERENCES crm.deliveries (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  product_id UUID REFERENCES crm.products (id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  reference TEXT,
  quantity NUMERIC(14, 3) NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(14, 2) NOT NULL CHECK (unit_cost >= 0),
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0)
);
CREATE INDEX ON crm.delivery_items (delivery_id);
CREATE INDEX ON crm.delivery_items (product_id);

-- document_id is the invoice the piece was sold on; NULL while it is in the shop.
CREATE TABLE crm.serials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES crm.products (id) ON DELETE CASCADE,
  serial TEXT NOT NULL CHECK (TRIM(serial) <> ''),
  document_id UUID REFERENCES crm.documents (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, serial)
);
CREATE INDEX ON crm.serials (document_id);

-- 6. Import and closing the day -----------------------------------------------------
CREATE TABLE crm.product_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  added INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  undone_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.product_import_rows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  import_id UUID NOT NULL REFERENCES crm.product_imports (id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES crm.products (id) ON DELETE CASCADE,
  is_new BOOLEAN NOT NULL,
  old_price NUMERIC(14, 2),
  old_cost NUMERIC(14, 2),
  new_price NUMERIC(14, 2) NOT NULL,
  new_cost NUMERIC(14, 2) NOT NULL
);
CREATE INDEX ON crm.product_import_rows (import_id);

CREATE TABLE crm.day_closings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES crm.orgs (id) ON DELETE CASCADE,
  day DATE NOT NULL,
  opening NUMERIC(14, 2) NOT NULL CHECK (opening >= 0),
  cash_sales NUMERIC(14, 2) NOT NULL,
  taken_out NUMERIC(14, 2) NOT NULL CHECK (taken_out >= 0),
  expected NUMERIC(14, 2) NOT NULL,
  counted NUMERIC(14, 2) NOT NULL CHECK (counted >= 0),
  -- Below zero: money is missing.
  difference NUMERIC(14, 2) NOT NULL,
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, day)
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['suppliers','deliveries','delivery_items','reminders','serials','product_imports',
    'product_import_rows','day_closings'] LOOP
    EXECUTE format('ALTER TABLE crm.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY own_org ON crm.%I FOR ALL TO authenticated USING (org_id = (SELECT crm.my_org())) WITH CHECK (org_id = (SELECT crm.my_org()))', t);
    EXECUTE format('GRANT SELECT ON crm.%I TO authenticated', t);
  END LOOP;
END $$;
GRANT INSERT (name, phone), UPDATE (name, phone), DELETE ON crm.suppliers TO authenticated;

-- 7. Helpers, only for the functions below --------------------------------------------
-- Francs and kwanzas have no cents.
CREATE FUNCTION crm.round_money(p_amount NUMERIC, p_currency TEXT)
RETURNS NUMERIC LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$ SELECT ROUND(p_amount, CASE WHEN p_currency IN ('EUR', 'USD') THEN 2 ELSE 0 END) $$;

CREATE FUNCTION crm.discount_amount(p_gross NUMERIC, p_value NUMERIC, p_unit TEXT, p_currency TEXT)
RETURNS NUMERIC LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE amount NUMERIC;
BEGIN
  IF COALESCE(p_value, 0) = 0 THEN RETURN 0; END IF;
  IF p_value < 0 OR COALESCE(p_unit, 'amount') NOT IN ('percent', 'amount') THEN RAISE EXCEPTION 'Invalid discount'; END IF;
  amount := crm.round_money(CASE WHEN p_unit = 'percent' THEN p_gross * p_value / 100 ELSE p_value END, p_currency);
  IF amount > p_gross OR (p_unit = 'percent' AND p_value > 100) THEN RAISE EXCEPTION 'The discount is larger than the total'; END IF;
  RETURN amount;
END $$;

CREATE FUNCTION crm.move_stock(p_org UUID, p_product UUID, p_change NUMERIC, p_reason TEXT, p_document UUID DEFAULT NULL,
  p_delivery UUID DEFAULT NULL, p_note TEXT DEFAULT NULL)
RETURNS NUMERIC LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE left_over NUMERIC;
BEGIN
  UPDATE crm.products SET stock = stock + p_change, updated_at = NOW() WHERE id = p_product AND org_id = p_org
  RETURNING stock INTO left_over;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
  INSERT INTO crm.stock_movements (org_id, product_id, document_id, delivery_id, change, reason, note, stock_after, created_by, created_at)
  VALUES (p_org, p_product, p_document, p_delivery, p_change, p_reason, NULLIF(TRIM(p_note), ''), left_over, auth.uid(), clock_timestamp());
  RETURN left_over;
END $$;

-- Cash that came in on a day, less the cash given back for invoices cancelled that day.
CREATE FUNCTION crm.cash_taken(p_org UUID, p_day DATE, p_timezone TEXT)
RETURNS NUMERIC LANGUAGE sql STABLE SET search_path = ''
AS $$
  WITH bounds AS (SELECT p_day::TIMESTAMP AT TIME ZONE p_timezone AS since, (p_day + 1)::TIMESTAMP AT TIME ZONE p_timezone AS until)
  SELECT COALESCE((SELECT SUM(p.amount) FROM crm.payments p, bounds b
      WHERE p.org_id = p_org AND p.method = 'cash' AND p.created_at >= b.since AND p.created_at < b.until), 0)
    - COALESCE((SELECT SUM(p.amount) FROM crm.documents c JOIN crm.payments p ON p.document_id = c.source_id, bounds b
      WHERE c.org_id = p_org AND c.type = 'credit_note' AND p.method = 'cash' AND c.created_at >= b.since AND c.created_at < b.until), 0)
$$;

-- 8. Stock by hand ----------------------------------------------------------------------
DROP FUNCTION crm.adjust_stock(UUID, NUMERIC, TEXT);
-- p_serials: the serial numbers of the pieces taken out, so that the list keeps matching what is in the shop.
CREATE FUNCTION crm.adjust_stock(p_product UUID, p_change NUMERIC, p_reason TEXT, p_note TEXT DEFAULT NULL, p_serials TEXT[] DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org UUID := crm.require_org();
  left_over NUMERIC;
  gone INTEGER;
BEGIN
  IF COALESCE(p_change, 0) = 0 OR NOT COALESCE(p_reason = 'correction' OR (p_reason = 'restock' AND p_change > 0)
    OR (p_reason = 'removal' AND p_change < 0), FALSE) THEN
    RAISE EXCEPTION 'Invalid stock change';
  END IF;
  left_over := crm.move_stock(org, p_product, p_change, p_reason,
    p_note => CONCAT_WS(' · ', NULLIF(TRIM(p_note), ''), NULLIF(ARRAY_TO_STRING(p_serials, ', '), '')));
  IF p_reason = 'removal' AND left_over < 0 THEN RAISE EXCEPTION 'There is not that much in stock'; END IF;
  IF CARDINALITY(p_serials) > 0 THEN
    DELETE FROM crm.serials s WHERE s.org_id = org AND s.product_id = p_product AND s.document_id IS NULL AND s.serial = ANY (p_serials);
    GET DIAGNOSTICS gone = ROW_COUNT;
    IF gone <> CARDINALITY(p_serials) OR gone <> -p_change THEN RAISE EXCEPTION 'Give one serial number for each piece'; END IF;
  END IF;
END $$;

-- "This is what I counted": the difference is worked out here, so a sale made meanwhile is not lost.
CREATE FUNCTION crm.count_stock(p_product UUID, p_counted NUMERIC, p_note TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org UUID := crm.require_org();
  current_stock NUMERIC;
BEGIN
  IF p_counted IS NULL OR p_counted < 0 THEN RAISE EXCEPTION 'Invalid stock change'; END IF;
  SELECT p.stock INTO current_stock FROM crm.products p WHERE p.id = p_product AND p.org_id = org FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
  PERFORM crm.move_stock(org, p_product, p_counted - current_stock, 'count', p_note => p_note);
END $$;

-- 9. Documents ----------------------------------------------------------------------------
-- p_items: [{"product_id", "name", "quantity", "unit_price", "discount", "discount_unit", "serials": ["..."]}, ...]
-- p_discount with p_discount_unit is the discount on the whole document, after the ones on lines.
-- p_source: the document this one is made from. Invoicing it marks it, and what it is linked to, as invoiced.
-- p_sources: several delivery or transport notes of one customer, charged on one invoice.
-- p_id: chosen by the browser. Sending the same sale twice returns the first one instead of selling twice.
DROP FUNCTION crm.create_document(TEXT, JSONB, UUID, UUID, NUMERIC, NUMERIC, TEXT, DATE, TEXT, UUID, UUID);
CREATE FUNCTION crm.create_document(
  p_type TEXT, p_items JSONB, p_contact UUID DEFAULT NULL, p_company UUID DEFAULT NULL, p_discount NUMERIC DEFAULT 0,
  p_paid NUMERIC DEFAULT 0, p_method TEXT DEFAULT NULL, p_due_date DATE DEFAULT NULL, p_notes TEXT DEFAULT NULL,
  p_source UUID DEFAULT NULL, p_deal UUID DEFAULT NULL, p_discount_unit TEXT DEFAULT 'amount', p_sources UUID[] DEFAULT NULL,
  p_deliver_to TEXT DEFAULT NULL, p_vehicle TEXT DEFAULT NULL, p_route TEXT DEFAULT NULL, p_id UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org crm.orgs;
  doc UUID := COALESCE(p_id, gen_random_uuid());
  item RECORD;
  product crm.products;
  person crm.contacts;
  business crm.companies;
  source crm.documents;
  customer TEXT;
  this_year INTEGER := EXTRACT(YEAR FROM NOW());
  charged UUID[] := COALESCE(p_sources, '{}');
  doc_gross NUMERIC;
  doc_net NUMERIC;
  doc_discount NUMERIC;
  doc_total NUMERIC;
  line_gross NUMERIC;
  line_discount NUMERIC;
  paid_now NUMERIC := COALESCE(p_paid, 0);
  due DATE := p_due_date;
  piece TEXT;
  pieces TEXT[];
BEGIN
  -- Locking the business row hands out numbers one at a time, without gaps.
  SELECT * INTO org FROM crm.orgs o WHERE o.id = crm.require_org() FOR UPDATE;

  IF p_id IS NOT NULL THEN
    PERFORM 1 FROM crm.documents d WHERE d.id = p_id AND d.org_id = org.id;
    IF FOUND THEN RETURN p_id; END IF;
  END IF;

  IF p_type IS NULL OR p_type NOT IN ('quote', 'proforma', 'order', 'invoice', 'delivery_note', 'transport_note') THEN
    RAISE EXCEPTION 'Unknown document type';
  END IF;
  IF p_contact IS NOT NULL THEN
    SELECT * INTO person FROM crm.contacts c WHERE c.id = p_contact AND c.org_id = org.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
    customer := TRIM(person.first_name || ' ' || person.last_name);
  END IF;
  IF p_company IS NOT NULL THEN
    SELECT * INTO business FROM crm.companies c WHERE c.id = p_company AND c.org_id = org.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
    customer := CONCAT_WS(', ', business.name, customer);
  END IF;
  IF p_deal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM crm.deals d WHERE d.id = p_deal AND d.org_id = org.id) THEN
    RAISE EXCEPTION 'Lead not found';
  END IF;
  IF p_source IS NOT NULL THEN
    SELECT * INTO source FROM crm.documents d WHERE d.id = p_source AND d.org_id = org.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Document not found'; END IF;
    IF p_type = 'invoice' AND source.type NOT IN ('invoice', 'credit_note') THEN charged := charged || p_source; END IF;
  END IF;
  IF CARDINALITY(charged) > 0 THEN
    IF p_type <> 'invoice' OR (SELECT COUNT(*) FROM crm.documents d WHERE d.id = ANY (charged) AND d.org_id = org.id
      AND d.type NOT IN ('invoice', 'credit_note')) < (SELECT COUNT(DISTINCT c) FROM UNNEST(charged) c) THEN
      RAISE EXCEPTION 'Document not found';
    END IF;
    IF EXISTS (SELECT 1 FROM crm.documents d WHERE d.id = ANY (charged) AND d.status <> 'issued') THEN
      RAISE EXCEPTION 'This document was already invoiced';
    END IF;
    IF EXISTS (SELECT 1 FROM crm.documents d WHERE d.id = ANY (p_sources)
      AND (d.contact_id IS DISTINCT FROM p_contact OR d.company_id IS DISTINCT FROM p_company)) THEN
      RAISE EXCEPTION 'These documents are for different customers';
    END IF;
  END IF;

  SELECT SUM(l.gross), SUM(l.gross - crm.discount_amount(l.gross, l.discount, l.discount_unit, org.currency)) INTO doc_gross, doc_net
  FROM (SELECT crm.round_money(i.quantity * i.unit_price, org.currency) AS gross, i.discount, i.discount_unit
    FROM jsonb_to_recordset(p_items) AS i (quantity NUMERIC, unit_price NUMERIC, discount NUMERIC, discount_unit TEXT)) l;
  IF doc_net IS NULL THEN RAISE EXCEPTION 'The document is empty'; END IF;
  doc_discount := crm.discount_amount(doc_net, p_discount, p_discount_unit, org.currency);
  doc_total := doc_net - doc_discount;
  IF p_type <> 'invoice' AND paid_now <> 0 THEN RAISE EXCEPTION 'Only invoices can be paid'; END IF;
  IF paid_now < 0 OR paid_now > doc_total THEN RAISE EXCEPTION 'Invalid amount paid'; END IF;
  IF paid_now > 0 AND p_method IS NULL THEN RAISE EXCEPTION 'Choose a payment method'; END IF;
  IF customer IS NULL AND (p_type <> 'invoice' OR paid_now < doc_total) THEN RAISE EXCEPTION 'Choose a customer'; END IF;

  IF p_type = 'invoice' AND paid_now < doc_total THEN
    -- The customer's own delay applies when no date is given.
    due := COALESCE(due, CURRENT_DATE + COALESCE(person.payment_days, business.payment_days, 0));
    IF (person.credit_limit IS NOT NULL AND doc_total - paid_now + (SELECT COALESCE(SUM(d.owed), 0) FROM crm.documents d
        WHERE d.contact_id = person.id AND d.org_id = org.id) > person.credit_limit)
      OR (business.credit_limit IS NOT NULL AND doc_total - paid_now + (SELECT COALESCE(SUM(d.owed), 0) FROM crm.documents d
        WHERE d.company_id = business.id AND d.org_id = org.id) > business.credit_limit) THEN
      RAISE EXCEPTION 'This goes over the credit limit';
    END IF;
  END IF;

  INSERT INTO crm.documents (id, org_id, type, year, number, source_id, deal_id, contact_id, company_id, customer_name,
    due_date, notes, gross, discount, discount_value, discount_unit, tax_rate, total, paid, deliver_to, vehicle, route,
    status, invoice_id, created_by)
  SELECT doc, org.id, p_type, this_year, COALESCE(MAX(d.number), 0) + 1, p_source, p_deal, p_contact, p_company, customer,
    due, NULLIF(TRIM(p_notes), ''), doc_gross, doc_discount, COALESCE(p_discount, 0), COALESCE(p_discount_unit, 'amount'),
    org.tax_rate, doc_total, paid_now, NULLIF(TRIM(p_deliver_to), ''), NULLIF(TRIM(p_vehicle), ''), NULLIF(TRIM(p_route), ''),
    -- A delivery note made from an invoice is already charged for.
    CASE WHEN source.type = 'invoice' AND p_type IN ('delivery_note', 'transport_note') THEN 'invoiced' ELSE 'issued' END,
    CASE WHEN source.type = 'invoice' AND p_type IN ('delivery_note', 'transport_note') THEN source.id END,
    auth.uid()
  FROM crm.documents d WHERE d.org_id = org.id AND d.type = p_type AND d.year = this_year;

  FOR item IN
    SELECT i.* FROM ROWS FROM (jsonb_to_recordset(p_items) AS (product_id UUID, name TEXT, quantity NUMERIC, unit_price NUMERIC,
      discount NUMERIC, discount_unit TEXT, serials TEXT[]))
      WITH ORDINALITY AS i (product_id, name, quantity, unit_price, discount, discount_unit, serials, position)
  LOOP
    product := NULL;
    IF item.product_id IS NOT NULL THEN
      SELECT * INTO product FROM crm.products p WHERE p.id = item.product_id AND p.org_id = org.id;
      IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
    END IF;
    line_gross := crm.round_money(item.quantity * item.unit_price, org.currency);
    line_discount := crm.discount_amount(line_gross, item.discount, item.discount_unit, org.currency);
    SELECT ARRAY_AGG(TRIM(s) ORDER BY n) INTO pieces FROM UNNEST(item.serials) WITH ORDINALITY AS u (s, n) WHERE TRIM(s) <> '';

    INSERT INTO crm.document_items (org_id, document_id, position, product_id, name, reference, quantity, list_price, unit_price,
      discount_value, discount_unit, discount, total, unit_cost, serials)
    VALUES (org.id, doc, item.position, product.id, COALESCE(NULLIF(TRIM(item.name), ''), product.name), product.reference,
      item.quantity, COALESCE(product.price, item.unit_price), item.unit_price, COALESCE(item.discount, 0),
      COALESCE(item.discount_unit, 'amount'), line_discount, line_gross - line_discount, COALESCE(product.cost, 0), pieces);

    IF p_type = 'invoice' AND product.id IS NOT NULL THEN
      PERFORM crm.move_stock(org.id, product.id, -item.quantity, 'sale', doc);
      IF product.has_serials THEN
        IF COALESCE(CARDINALITY(pieces), 0) <> item.quantity THEN RAISE EXCEPTION 'Give one serial number for each piece'; END IF;
        FOREACH piece IN ARRAY pieces LOOP
          -- A piece never registered before is registered now, as sold.
          INSERT INTO crm.serials AS s (org_id, product_id, serial, document_id) VALUES (org.id, product.id, piece, doc)
          ON CONFLICT (product_id, serial) DO UPDATE SET document_id = doc WHERE s.document_id IS NULL;
          IF NOT FOUND THEN RAISE EXCEPTION 'This serial number was already sold'; END IF;
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  IF paid_now > 0 THEN
    INSERT INTO crm.payments (org_id, document_id, method, amount, created_by)
    VALUES (org.id, doc, p_method, paid_now, auth.uid());
  END IF;

  -- Also what these documents came from (the order) and what was made from them (its delivery notes), so nothing is charged twice.
  IF CARDINALITY(charged) > 0 THEN
    WITH RECURSIVE up AS (
      SELECT d.id, d.source_id FROM crm.documents d WHERE d.id = ANY (charged)
      UNION SELECT d.id, d.source_id FROM crm.documents d JOIN up ON d.id = up.source_id WHERE d.type NOT IN ('invoice', 'credit_note')
    ), down AS (
      SELECT d.id FROM crm.documents d WHERE d.id = ANY (charged)
      UNION SELECT d.id FROM crm.documents d JOIN down ON d.source_id = down.id WHERE d.type NOT IN ('invoice', 'credit_note')
    )
    UPDATE crm.documents SET status = 'invoiced', invoice_id = doc
    WHERE org_id = org.id AND status = 'issued' AND (id IN (SELECT up.id FROM up) OR id IN (SELECT down.id FROM down));
  END IF;
  RETURN doc;
END $$;

-- An issued invoice is never edited or deleted: a credit note cancels it and returns the stock.
-- What it charged for (quote, order, delivery notes) can be invoiced again.
CREATE OR REPLACE FUNCTION crm.cancel_invoice(p_document UUID, p_reason TEXT)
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
    gross, discount, discount_value, discount_unit, tax_rate, total, created_by)
  SELECT credit, org, 'credit_note', this_year, COALESCE(MAX(d.number), 0) + 1, invoice.id, invoice.contact_id,
    invoice.company_id, invoice.customer_name, NULLIF(TRIM(p_reason), ''), invoice.gross, invoice.discount, invoice.discount_value,
    invoice.discount_unit, invoice.tax_rate, invoice.total, auth.uid()
  FROM crm.documents d WHERE d.org_id = org AND d.type = 'credit_note' AND d.year = this_year;

  FOR item IN SELECT * FROM crm.document_items i WHERE i.document_id = invoice.id ORDER BY i.position LOOP
    INSERT INTO crm.document_items (org_id, document_id, position, product_id, name, reference, quantity, list_price, unit_price,
      discount_value, discount_unit, discount, total, unit_cost, serials)
    VALUES (org, credit, item.position, item.product_id, item.name, item.reference, item.quantity, item.list_price, item.unit_price,
      item.discount_value, item.discount_unit, item.discount, item.total, item.unit_cost, item.serials);
    IF item.product_id IS NOT NULL THEN
      PERFORM crm.move_stock(org, item.product_id, item.quantity, 'refund', credit);
    END IF;
  END LOOP;
  UPDATE crm.serials SET document_id = NULL WHERE document_id = invoice.id AND org_id = org;
  UPDATE crm.documents SET status = 'issued', invoice_id = NULL WHERE invoice_id = invoice.id AND org_id = org;
  RETURN credit;
END $$;

-- Remembers that a reminder was sent for these unpaid invoices.
CREATE FUNCTION crm.log_reminder(p_documents UUID[])
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE org UUID := crm.require_org();
BEGIN
  INSERT INTO crm.reminders (org_id, document_id, created_by)
  SELECT org, d.id, auth.uid() FROM crm.documents d WHERE d.id = ANY (p_documents) AND d.org_id = org AND d.owed > 0;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document not found'; END IF;
END $$;

-- 10. Deliveries from suppliers ----------------------------------------------------------------
-- p_items: [{"product_id", "quantity", "unit_cost", "unit_price", "serials": ["..."]}, ...]
CREATE FUNCTION crm.receive_delivery(p_items JSONB, p_supplier UUID DEFAULT NULL, p_supplier_invoice TEXT DEFAULT NULL,
  p_paid BOOLEAN DEFAULT TRUE, p_id UUID DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org crm.orgs;
  delivery UUID := COALESCE(p_id, gen_random_uuid());
  supplier crm.suppliers;
  product crm.products;
  item RECORD;
  piece TEXT;
  delivery_total NUMERIC;
  this_year INTEGER := EXTRACT(YEAR FROM NOW());
BEGIN
  SELECT * INTO org FROM crm.orgs o WHERE o.id = crm.require_org() FOR UPDATE;
  IF p_id IS NOT NULL THEN
    PERFORM 1 FROM crm.deliveries d WHERE d.id = p_id AND d.org_id = org.id;
    IF FOUND THEN RETURN p_id; END IF;
  END IF;
  IF p_supplier IS NOT NULL THEN
    SELECT * INTO supplier FROM crm.suppliers s WHERE s.id = p_supplier AND s.org_id = org.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Supplier not found'; END IF;
  END IF;
  SELECT SUM(crm.round_money(i.quantity * i.unit_cost, org.currency)) INTO delivery_total
  FROM jsonb_to_recordset(p_items) AS i (quantity NUMERIC, unit_cost NUMERIC);
  IF delivery_total IS NULL THEN RAISE EXCEPTION 'The delivery is empty'; END IF;

  INSERT INTO crm.deliveries (id, org_id, year, number, supplier_id, supplier_name, supplier_invoice, total, paid, created_by)
  SELECT delivery, org.id, this_year, COALESCE(MAX(d.number), 0) + 1, supplier.id, supplier.name,
    NULLIF(TRIM(p_supplier_invoice), ''), delivery_total, COALESCE(p_paid, TRUE), auth.uid()
  FROM crm.deliveries d WHERE d.org_id = org.id AND d.year = this_year;

  FOR item IN
    SELECT i.* FROM ROWS FROM (jsonb_to_recordset(p_items) AS (product_id UUID, quantity NUMERIC, unit_cost NUMERIC,
      unit_price NUMERIC, serials TEXT[])) WITH ORDINALITY AS i (product_id, quantity, unit_cost, unit_price, serials, position)
  LOOP
    SELECT * INTO product FROM crm.products p WHERE p.id = item.product_id AND p.org_id = org.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
    INSERT INTO crm.delivery_items (org_id, delivery_id, position, product_id, name, reference, quantity, unit_cost, unit_price)
    VALUES (org.id, delivery, item.position, product.id, product.name, product.reference, item.quantity, item.unit_cost,
      COALESCE(item.unit_price, product.price));
    UPDATE crm.products SET cost = item.unit_cost, price = COALESCE(item.unit_price, price),
      supplier_id = COALESCE(supplier_id, supplier.id) WHERE id = product.id;
    PERFORM crm.move_stock(org.id, product.id, item.quantity, 'delivery', p_delivery => delivery);
    IF product.has_serials AND item.serials IS NOT NULL THEN
      IF CARDINALITY(item.serials) > item.quantity THEN RAISE EXCEPTION 'Give one serial number for each piece'; END IF;
      FOREACH piece IN ARRAY item.serials LOOP
        CONTINUE WHEN COALESCE(TRIM(piece), '') = '';
        INSERT INTO crm.serials (org_id, product_id, serial) VALUES (org.id, product.id, TRIM(piece)) ON CONFLICT DO NOTHING;
        IF NOT FOUND THEN RAISE EXCEPTION 'This serial number already exists'; END IF;
      END LOOP;
    END IF;
  END LOOP;
  RETURN delivery;
END $$;

CREATE FUNCTION crm.pay_delivery(p_delivery UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  UPDATE crm.deliveries SET paid = TRUE WHERE id = p_delivery AND org_id = crm.require_org() AND NOT paid;
  IF NOT FOUND THEN RAISE EXCEPTION 'This delivery is already paid'; END IF;
END $$;

-- 11. Importing products ------------------------------------------------------------------------
-- p_rows: [{"product_id" (when the shop already has it), "name", "reference", "barcode", "category", "cost", "price", "quantity"}, ...]
-- Products the shop already has keep their stock; their prices change only when p_update_prices is true.
CREATE FUNCTION crm.import_products(p_rows JSONB, p_update_prices BOOLEAN DEFAULT TRUE)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org UUID := crm.require_org();
  batch UUID := gen_random_uuid();
  item RECORD;
  product crm.products;
  new_id UUID;
  n_added INTEGER := 0;
  n_updated INTEGER := 0;
BEGIN
  PERFORM 1 FROM crm.orgs o WHERE o.id = org FOR UPDATE;
  INSERT INTO crm.product_imports (id, org_id, created_by) VALUES (batch, org, auth.uid());
  FOR item IN SELECT * FROM jsonb_to_recordset(p_rows) AS i (product_id UUID, name TEXT, reference TEXT, barcode TEXT,
    category TEXT, cost NUMERIC, price NUMERIC, quantity NUMERIC)
  LOOP
    IF item.product_id IS NOT NULL THEN
      SELECT * INTO product FROM crm.products p WHERE p.id = item.product_id AND p.org_id = org FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
      CONTINUE WHEN NOT COALESCE(p_update_prices, FALSE);
      UPDATE crm.products SET price = COALESCE(item.price, price), cost = COALESCE(item.cost, cost), updated_at = NOW()
      WHERE id = product.id;
      INSERT INTO crm.product_import_rows (org_id, import_id, product_id, is_new, old_price, old_cost, new_price, new_cost)
      VALUES (org, batch, product.id, FALSE, product.price, product.cost, COALESCE(item.price, product.price), COALESCE(item.cost, product.cost));
      n_updated := n_updated + 1;
    ELSE
      IF COALESCE(TRIM(item.name), '') = '' OR item.price IS NULL OR COALESCE(item.quantity, 0) < 0 THEN
        RAISE EXCEPTION 'A line has no name or no price';
      END IF;
      BEGIN
        INSERT INTO crm.products (org_id, name, reference, barcode, category, cost, price)
        VALUES (org, TRIM(item.name), item.reference, NULLIF(TRIM(item.barcode), ''), NULLIF(TRIM(item.category), ''),
          COALESCE(item.cost, 0), item.price) RETURNING id INTO new_id;
      EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Two products have the same reference or barcode';
      END;
      IF COALESCE(item.quantity, 0) > 0 THEN PERFORM crm.move_stock(org, new_id, item.quantity, 'import'); END IF;
      INSERT INTO crm.product_import_rows (org_id, import_id, product_id, is_new, new_price, new_cost)
      VALUES (org, batch, new_id, TRUE, item.price, COALESCE(item.cost, 0));
      n_added := n_added + 1;
    END IF;
  END LOOP;
  IF n_added + n_updated = 0 THEN RAISE EXCEPTION 'There is nothing to import'; END IF;
  UPDATE crm.product_imports SET added = n_added, updated = n_updated WHERE id = batch;
  RETURN jsonb_build_object('id', batch, 'added', n_added, 'updated', n_updated);
END $$;

-- Takes an import back while its new products are unused. Prices changed again since then stay.
CREATE FUNCTION crm.undo_import(p_import UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE org UUID := crm.require_org();
BEGIN
  PERFORM 1 FROM crm.orgs o WHERE o.id = org FOR UPDATE;
  UPDATE crm.product_imports SET undone_at = NOW() WHERE id = p_import AND org_id = org AND undone_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'This import was already undone'; END IF;
  IF EXISTS (
    SELECT 1 FROM crm.product_import_rows r WHERE r.import_id = p_import AND r.is_new AND (
      EXISTS (SELECT 1 FROM crm.document_items i WHERE i.product_id = r.product_id)
      OR EXISTS (SELECT 1 FROM crm.stock_movements m WHERE m.product_id = r.product_id AND m.reason <> 'import'))
  ) THEN
    RAISE EXCEPTION 'Some of these products were already used';
  END IF;
  UPDATE crm.products p SET price = CASE WHEN p.price = r.new_price THEN r.old_price ELSE p.price END,
    cost = CASE WHEN p.cost = r.new_cost THEN r.old_cost ELSE p.cost END, updated_at = NOW()
  FROM crm.product_import_rows r WHERE r.import_id = p_import AND NOT r.is_new AND p.id = r.product_id AND p.org_id = org;
  DELETE FROM crm.products p USING crm.product_import_rows r
  WHERE r.import_id = p_import AND r.is_new AND p.id = r.product_id AND p.org_id = org;
END $$;

-- 12. Closing the day ---------------------------------------------------------------------------
-- Closing the same day again replaces it, so a wrong count can be corrected.
CREATE FUNCTION crm.close_day(p_day DATE, p_opening NUMERIC, p_taken_out NUMERIC, p_counted NUMERIC, p_timezone TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  org UUID := crm.require_org();
  cash NUMERIC;
  should_have NUMERIC;
  closing crm.day_closings;
BEGIN
  IF p_day IS NULL OR p_day > (NOW() AT TIME ZONE p_timezone)::DATE THEN RAISE EXCEPTION 'This day is not over yet'; END IF;
  IF p_counted IS NULL OR p_counted < 0 OR COALESCE(p_opening, 0) < 0 OR COALESCE(p_taken_out, 0) < 0 THEN
    RAISE EXCEPTION 'Invalid amount';
  END IF;
  cash := crm.cash_taken(org, p_day, p_timezone);
  should_have := COALESCE(p_opening, 0) + cash - COALESCE(p_taken_out, 0);
  INSERT INTO crm.day_closings (org_id, day, opening, cash_sales, taken_out, expected, counted, difference, created_by)
  VALUES (org, p_day, COALESCE(p_opening, 0), cash, COALESCE(p_taken_out, 0), should_have, p_counted, p_counted - should_have, auth.uid())
  ON CONFLICT (org_id, day) DO UPDATE SET opening = EXCLUDED.opening, cash_sales = EXCLUDED.cash_sales,
    taken_out = EXCLUDED.taken_out, expected = EXCLUDED.expected, counted = EXCLUDED.counted,
    difference = EXCLUDED.difference, created_by = EXCLUDED.created_by, created_at = NOW()
  RETURNING * INTO closing;
  RETURN to_jsonb(closing) - 'org_id' - 'created_by';
END $$;

-- What the closing form starts from: cash sales so far, the last count, and this day's closing if there is one.
CREATE FUNCTION crm.cash_day(p_day DATE, p_timezone TEXT)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE org UUID := crm.require_org();
BEGIN
  RETURN jsonb_build_object(
    'cash_sales', crm.cash_taken(org, p_day, p_timezone),
    'last_counted', (SELECT c.counted FROM crm.day_closings c WHERE c.org_id = org AND c.day < p_day ORDER BY c.day DESC LIMIT 1),
    'closing', (SELECT to_jsonb(c) - 'org_id' - 'created_by' FROM crm.day_closings c WHERE c.org_id = org AND c.day = p_day)
  );
END $$;

-- 13. Totals ---------------------------------------------------------------------------------------
-- A discount on the whole document is spread over its lines, so products add up to what was really sold.
CREATE VIEW crm.sold_items WITH (security_invoker = TRUE) AS
SELECT i.document_id, i.product_id, i.name, i.reference, i.quantity, s.created_at,
  CASE WHEN s.total + s.discount > 0 THEN i.total * s.total / (s.total + s.discount) ELSE 0 END AS total,
  i.quantity * i.unit_cost AS cost
FROM crm.document_items i JOIN crm.documents s ON s.id = i.document_id
WHERE s.type = 'invoice' AND s.status = 'issued';
GRANT SELECT ON crm.sold_items TO authenticated;

CREATE OR REPLACE FUNCTION crm.shop_summary(p_days INTEGER, p_timezone TEXT)
RETURNS JSONB LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH days AS (
    SELECT d::DATE AS day FROM generate_series(
      (NOW() AT TIME ZONE p_timezone)::DATE - (LEAST(p_days, 366) - 1), (NOW() AT TIME ZONE p_timezone)::DATE, INTERVAL '1 day') d
  ), start AS (
    SELECT MIN(day)::TIMESTAMP AT TIME ZONE p_timezone AS since FROM days
  ), recent AS (
    SELECT s.id, s.total, (s.created_at AT TIME ZONE p_timezone)::DATE AS day
    FROM crm.documents s WHERE s.type = 'invoice' AND s.status = 'issued' AND s.created_at >= (SELECT since FROM start)
  ), items AS (
    SELECT * FROM crm.sold_items i WHERE i.created_at >= (SELECT since FROM start)
  ), costs AS (
    SELECT i.document_id, SUM(i.cost) AS cost FROM items i GROUP BY i.document_id
  )
  SELECT jsonb_build_object(
    'days', (SELECT jsonb_agg(x ORDER BY x.day) FROM (
      SELECT d.day, COALESCE(SUM(r.total), 0) AS total, COUNT(r.id) AS sales, ROUND(COALESCE(SUM(r.total - COALESCE(c.cost, 0)), 0), 2) AS profit
      FROM days d LEFT JOIN recent r ON r.day = d.day LEFT JOIN costs c ON c.document_id = r.id GROUP BY d.day) x),
    'owed', (SELECT COALESCE(SUM(s.owed), 0) FROM crm.documents s WHERE s.owed > 0),
    'unpaid', (SELECT COUNT(*) FROM crm.documents s WHERE s.owed > 0),
    'low_stock', (SELECT COUNT(*) FROM crm.products p WHERE p.stock <= p.low_stock),
    'top', (SELECT COALESCE(jsonb_agg(x ORDER BY x.total DESC, x.name), '[]') FROM (
      SELECT i.name, SUM(i.quantity) AS quantity, ROUND(SUM(i.total), 2) AS total
      FROM items i GROUP BY i.name ORDER BY 3 DESC, 1 LIMIT 5) x)
  )
$$;

-- Everything sold between two days, both included. The payment methods, with 'credit' for what is still owed, add up to 'sold'.
CREATE FUNCTION crm.shop_report(p_from DATE, p_to DATE, p_timezone TEXT)
RETURNS JSONB LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH bounds AS (
    SELECT p_from::TIMESTAMP AT TIME ZONE p_timezone AS since, (p_to + 1)::TIMESTAMP AT TIME ZONE p_timezone AS until
  ), sales AS (
    SELECT s.id, s.total, s.owed FROM crm.documents s, bounds b
    WHERE s.type = 'invoice' AND s.status = 'issued' AND s.created_at >= b.since AND s.created_at < b.until
  ), items AS (
    SELECT i.* FROM crm.sold_items i, bounds b WHERE i.created_at >= b.since AND i.created_at < b.until
  ), methods AS (
    SELECT p.method, SUM(p.amount) AS total FROM crm.payments p JOIN sales s ON s.id = p.document_id GROUP BY p.method
    UNION ALL SELECT 'credit', SUM(s.owed) FROM sales s HAVING SUM(s.owed) > 0
  )
  SELECT jsonb_build_object(
    'sold', (SELECT COALESCE(SUM(s.total), 0) FROM sales s),
    'sales', (SELECT COUNT(*) FROM sales),
    'profit', ROUND((SELECT COALESCE(SUM(s.total), 0) FROM sales s) - (SELECT COALESCE(SUM(i.cost), 0) FROM items i), 2),
    'products', (SELECT COALESCE(jsonb_agg(x ORDER BY x.total DESC, x.name), '[]') FROM (
      SELECT i.name, MAX(i.reference) AS reference, SUM(i.quantity) AS quantity, ROUND(SUM(i.total), 2) AS total,
        ROUND(SUM(i.total) - SUM(i.cost), 2) AS profit
      FROM items i GROUP BY i.name) x),
    'methods', (SELECT COALESCE(jsonb_agg(m ORDER BY m.total DESC, m.method), '[]') FROM methods m)
  )
$$;

-- Who owes what. An invoice is late from the day after its due date.
CREATE FUNCTION crm.debts(p_today DATE)
RETURNS JSONB LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH unpaid AS (
    SELECT s.contact_id, CASE WHEN s.contact_id IS NULL THEN s.company_id END AS company_id, s.customer_name, s.owed, s.due_date,
      COALESCE(s.due_date < p_today, FALSE) AS is_late
    FROM crm.documents s WHERE s.owed > 0
  ), customers AS (
    SELECT u.contact_id, u.company_id, MAX(u.customer_name) AS name, SUM(u.owed) AS owed,
      COALESCE(SUM(u.owed) FILTER (WHERE u.is_late), 0) AS late, COUNT(*) AS invoices, MIN(u.due_date) AS due_date
    FROM unpaid u GROUP BY u.contact_id, u.company_id, CASE WHEN u.contact_id IS NULL AND u.company_id IS NULL THEN u.customer_name END
  )
  SELECT jsonb_build_object(
    'owed', (SELECT COALESCE(SUM(u.owed), 0) FROM unpaid u),
    'late', (SELECT COALESCE(SUM(u.owed), 0) FROM unpaid u WHERE u.is_late),
    'invoices', (SELECT COUNT(*) FROM unpaid),
    'late_invoices', (SELECT COUNT(*) FROM unpaid u WHERE u.is_late),
    'customers', (SELECT COALESCE(jsonb_agg(c ORDER BY c.due_date, c.owed DESC, c.name), '[]') FROM customers c)
  )
$$;

-- 14. Who may call what -----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION crm.set_reference(), crm.round_money(NUMERIC, TEXT), crm.discount_amount(NUMERIC, NUMERIC, TEXT, TEXT),
  crm.move_stock(UUID, UUID, NUMERIC, TEXT, UUID, UUID, TEXT), crm.cash_taken(UUID, DATE, TEXT),
  crm.adjust_stock(UUID, NUMERIC, TEXT, TEXT, TEXT[]), crm.count_stock(UUID, NUMERIC, TEXT),
  crm.create_document(TEXT, JSONB, UUID, UUID, NUMERIC, NUMERIC, TEXT, DATE, TEXT, UUID, UUID, TEXT, UUID[], TEXT, TEXT, TEXT, UUID),
  crm.log_reminder(UUID[]), crm.receive_delivery(JSONB, UUID, TEXT, BOOLEAN, UUID), crm.pay_delivery(UUID),
  crm.import_products(JSONB, BOOLEAN), crm.undo_import(UUID), crm.close_day(DATE, NUMERIC, NUMERIC, NUMERIC, TEXT),
  crm.cash_day(DATE, TEXT), crm.shop_report(DATE, DATE, TEXT), crm.debts(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crm.adjust_stock(UUID, NUMERIC, TEXT, TEXT, TEXT[]), crm.count_stock(UUID, NUMERIC, TEXT),
  crm.create_document(TEXT, JSONB, UUID, UUID, NUMERIC, NUMERIC, TEXT, DATE, TEXT, UUID, UUID, TEXT, UUID[], TEXT, TEXT, TEXT, UUID),
  crm.log_reminder(UUID[]), crm.receive_delivery(JSONB, UUID, TEXT, BOOLEAN, UUID), crm.pay_delivery(UUID),
  crm.import_products(JSONB, BOOLEAN), crm.undo_import(UUID), crm.close_day(DATE, NUMERIC, NUMERIC, NUMERIC, TEXT),
  crm.cash_day(DATE, TEXT), crm.shop_report(DATE, DATE, TEXT), crm.debts(DATE) TO authenticated;

NOTIFY pgrst, 'reload schema';
