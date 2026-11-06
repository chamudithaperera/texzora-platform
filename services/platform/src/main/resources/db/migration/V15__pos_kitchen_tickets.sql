ALTER TABLE pos_sale_line ADD CONSTRAINT pos_sale_line_tenant_id_unique UNIQUE (tenant_id, id);

CREATE TABLE pos_kitchen_ticket (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 sale_id uuid NOT NULL,
 ticket_number bigint NOT NULL CHECK (ticket_number > 0),
 table_name varchar(100),
 order_type varchar(20) NOT NULL,
 station varchar(100) NOT NULL DEFAULT 'Hot kitchen',
 status varchar(20) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','PREPARING','READY','COMPLETED','CANCELLED')),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 started_at timestamptz,
 ready_at timestamptz,
 completed_at timestamptz,
 UNIQUE (tenant_id, id),
 UNIQUE (tenant_id, sale_id),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id),
 FOREIGN KEY (tenant_id, sale_id) REFERENCES pos_sale(tenant_id, id)
);
CREATE INDEX pos_kitchen_ticket_board ON pos_kitchen_ticket(tenant_id, branch_id, status, created_at, id);

CREATE TABLE pos_kitchen_ticket_line (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 ticket_id uuid NOT NULL,
 sale_line_id uuid NOT NULL,
 name varchar(160) NOT NULL,
 quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
 note varchar(500) NOT NULL DEFAULT '',
 UNIQUE (tenant_id, sale_line_id),
 FOREIGN KEY (tenant_id, ticket_id) REFERENCES pos_kitchen_ticket(tenant_id, id),
 FOREIGN KEY (tenant_id, sale_line_id) REFERENCES pos_sale_line(tenant_id, id)
);

DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['pos_kitchen_ticket','pos_kitchen_ticket_line'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid)',tab);
 END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON pos_kitchen_ticket TO texzora_runtime;
GRANT SELECT, INSERT ON pos_kitchen_ticket_line TO texzora_runtime;
