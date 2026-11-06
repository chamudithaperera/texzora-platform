CREATE TABLE pos_supplier (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL REFERENCES tenant(id),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 name varchar(160) NOT NULL,
 contact_person varchar(160),
 email varchar(254),
 phone varchar(40),
 address varchar(500) NOT NULL DEFAULT '',
 tax_number varchar(80),
 notes varchar(1000) NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX pos_supplier_name_unique ON pos_supplier(tenant_id, lower(name));
CREATE UNIQUE INDEX pos_supplier_email_unique ON pos_supplier(tenant_id, lower(email)) WHERE email IS NOT NULL;

CREATE TABLE pos_purchase_counter (
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 next_number bigint NOT NULL DEFAULT 1 CHECK (next_number > 0),
 PRIMARY KEY (tenant_id, branch_id),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id)
);

CREATE TABLE pos_purchase (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 supplier_id uuid NOT NULL,
 purchase_number bigint NOT NULL CHECK (purchase_number > 0),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 status varchar(24) NOT NULL CHECK (status IN ('ORDERED','RECEIVED','CANCELLED')),
 order_date date NOT NULL,
 expected_date date,
 subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
 tax_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate BETWEEN 0 AND 100),
 tax numeric(14,2) NOT NULL CHECK (tax >= 0),
 total numeric(14,2) NOT NULL CHECK (total >= 0),
 notes varchar(1000) NOT NULL DEFAULT '',
 created_by uuid NOT NULL REFERENCES owner_identity(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, id),
 UNIQUE (tenant_id, branch_id, purchase_number),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id),
 FOREIGN KEY (tenant_id, supplier_id) REFERENCES pos_supplier(tenant_id, id),
 CHECK (total = subtotal + tax)
);

CREATE TABLE pos_purchase_line (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 purchase_id uuid NOT NULL,
 item_id uuid,
 description varchar(200) NOT NULL,
 quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
 received_quantity numeric(14,3) NOT NULL DEFAULT 0 CHECK (received_quantity >= 0 AND received_quantity <= quantity),
 unit_cost numeric(14,2) NOT NULL CHECK (unit_cost >= 0),
 line_total numeric(14,2) NOT NULL CHECK (line_total >= 0),
 FOREIGN KEY (tenant_id, purchase_id) REFERENCES pos_purchase(tenant_id, id),
 FOREIGN KEY (tenant_id, item_id) REFERENCES pos_item(tenant_id, id)
);
CREATE INDEX pos_purchase_history ON pos_purchase(tenant_id, branch_id, created_at DESC, id);
CREATE INDEX pos_purchase_line_purchase ON pos_purchase_line(tenant_id, purchase_id, id);

DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['pos_supplier','pos_purchase_counter','pos_purchase','pos_purchase_line'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid)',tab);
 END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON pos_supplier, pos_purchase_counter, pos_purchase, pos_purchase_line TO texzora_runtime;
