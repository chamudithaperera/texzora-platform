CREATE TABLE pos_customer_group (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL REFERENCES tenant(id),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 name varchar(100) NOT NULL,
 description varchar(500) NOT NULL DEFAULT '',
 discount_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_rate BETWEEN 0 AND 100),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, id)
);

CREATE UNIQUE INDEX pos_customer_group_name_unique
  ON pos_customer_group(tenant_id, lower(name));

CREATE TABLE pos_customer (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL REFERENCES tenant(id),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 group_id uuid,
 name varchar(160) NOT NULL,
 email varchar(254),
 phone varchar(40),
 address varchar(500) NOT NULL DEFAULT '',
 notes varchar(1000) NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT true,
 visit_count bigint NOT NULL DEFAULT 0 CHECK (visit_count >= 0),
 lifetime_spend numeric(14,2) NOT NULL DEFAULT 0 CHECK (lifetime_spend >= 0),
 last_visit_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, id),
 FOREIGN KEY (tenant_id, group_id) REFERENCES pos_customer_group(tenant_id, id)
);

CREATE INDEX pos_customer_directory
  ON pos_customer(tenant_id, active, lower(name), id);
CREATE UNIQUE INDEX pos_customer_email_unique
  ON pos_customer(tenant_id, lower(email)) WHERE email IS NOT NULL;

DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['pos_customer_group','pos_customer'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid)',tab);
 END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON pos_customer_group, pos_customer TO texzora_runtime;
