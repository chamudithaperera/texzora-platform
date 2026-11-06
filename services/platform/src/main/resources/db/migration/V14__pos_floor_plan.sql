CREATE TABLE pos_floor (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 name varchar(100) NOT NULL,
 sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
 active boolean NOT NULL DEFAULT true,
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, id),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id)
);
CREATE UNIQUE INDEX pos_floor_name_unique ON pos_floor(tenant_id, branch_id, lower(name));

CREATE TABLE pos_dining_table (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 floor_id uuid NOT NULL,
 name varchar(100) NOT NULL,
 capacity integer NOT NULL CHECK (capacity BETWEEN 1 AND 100),
 status varchar(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE','OCCUPIED','RESERVED','OUT_OF_SERVICE')),
 active boolean NOT NULL DEFAULT true,
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, id),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id),
 FOREIGN KEY (tenant_id, floor_id) REFERENCES pos_floor(tenant_id, id)
);
CREATE UNIQUE INDEX pos_dining_table_name_unique ON pos_dining_table(tenant_id, branch_id, lower(name));
CREATE INDEX pos_dining_table_floor_order ON pos_dining_table(tenant_id, branch_id, floor_id, active DESC, lower(name));

DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['pos_floor','pos_dining_table'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid)',tab);
 END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON pos_floor, pos_dining_table TO texzora_runtime;
