-- Runtime access is separate from migration ownership. Login credentials are provisioned privately.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='texzora_runtime') THEN
    CREATE ROLE texzora_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END $$;
CREATE TABLE pos_settings (
 tenant_id uuid PRIMARY KEY REFERENCES tenant(id), version bigint NOT NULL DEFAULT 0,
 tax_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK(tax_rate BETWEEN 0 AND 100),
 service_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK(service_rate BETWEEN 0 AND 100)
);
CREATE TABLE pos_category (
 id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES tenant(id), version bigint NOT NULL DEFAULT 0,
 name varchar(100) NOT NULL, archived boolean NOT NULL DEFAULT false,
 UNIQUE(tenant_id,id)
);
CREATE TABLE pos_item (
 id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES tenant(id), category_id uuid NOT NULL,
 version bigint NOT NULL DEFAULT 0, name varchar(120) NOT NULL, description varchar(500) NOT NULL DEFAULT '',
 price numeric(14,2) NOT NULL CHECK(price>=0), available boolean NOT NULL DEFAULT true,
 archived boolean NOT NULL DEFAULT false, UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,category_id) REFERENCES pos_category(tenant_id,id)
);
ALTER TABLE branch ADD CONSTRAINT branch_tenant_id_unique UNIQUE(tenant_id,id);
CREATE TABLE pos_receipt_counter (
 tenant_id uuid NOT NULL, branch_id uuid NOT NULL, next_number bigint NOT NULL DEFAULT 1,
 PRIMARY KEY(tenant_id,branch_id), FOREIGN KEY(tenant_id,branch_id) REFERENCES branch(tenant_id,id)
);
CREATE TABLE pos_sale (
 id uuid PRIMARY KEY, tenant_id uuid NOT NULL, branch_id uuid NOT NULL,
 receipt_number bigint NOT NULL, idempotency_key uuid NOT NULL, request_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), cashier_id uuid NOT NULL REFERENCES owner_identity(id),
 subtotal numeric(14,2) NOT NULL, tax numeric(14,2) NOT NULL, service_charge numeric(14,2) NOT NULL,
 total numeric(14,2) NOT NULL CHECK(total>0), receipt jsonb NOT NULL,
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,branch_id,receipt_number), UNIQUE(tenant_id,branch_id,idempotency_key),
 FOREIGN KEY(tenant_id,branch_id) REFERENCES branch(tenant_id,id)
);
CREATE TABLE pos_sale_line (
 id uuid PRIMARY KEY, tenant_id uuid NOT NULL, sale_id uuid NOT NULL, item_id uuid NOT NULL,
 name varchar(120) NOT NULL, quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 999),
 unit_price numeric(14,2) NOT NULL CHECK(unit_price>=0), line_total numeric(14,2) NOT NULL,
 FOREIGN KEY(tenant_id,sale_id) REFERENCES pos_sale(tenant_id,id),
 FOREIGN KEY(tenant_id,item_id) REFERENCES pos_item(tenant_id,id)
);
CREATE TABLE pos_cash_payment (
 id uuid PRIMARY KEY, tenant_id uuid NOT NULL, sale_id uuid NOT NULL,
 amount numeric(14,2) NOT NULL CHECK(amount>0), tendered numeric(14,2) NOT NULL,
 change numeric(14,2) NOT NULL CHECK(change>=0), UNIQUE(tenant_id,sale_id),
 CHECK(tendered=amount+change), FOREIGN KEY(tenant_id,sale_id) REFERENCES pos_sale(tenant_id,id)
);
CREATE INDEX pos_sale_history ON pos_sale(tenant_id,branch_id,created_at DESC,id);
DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['pos_settings','pos_category','pos_item','pos_receipt_counter','pos_sale','pos_sale_line','pos_cash_payment'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid)',tab);
 END LOOP;
END $$;
GRANT USAGE ON SCHEMA public TO texzora_runtime;
-- Existing platform tables retain their application behavior under the restricted login.
GRANT SELECT,INSERT,UPDATE,DELETE ON admin_identity,plan,tenant,owner_identity,owner_membership,branch,hostname_reservation,subscription,lead,audit_event,one_time_token,platform_setting,rate_bucket,spring_session,spring_session_attributes TO texzora_runtime;
GRANT SELECT,INSERT,UPDATE ON pos_settings,pos_category,pos_item,pos_receipt_counter TO texzora_runtime;
GRANT SELECT,INSERT ON pos_sale,pos_sale_line,pos_cash_payment TO texzora_runtime;
