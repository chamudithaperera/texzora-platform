CREATE TABLE pos_ingredient (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL REFERENCES tenant(id),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 name varchar(160) NOT NULL,
 category varchar(100) NOT NULL DEFAULT 'General',
 unit varchar(20) NOT NULL,
 reorder_level numeric(14,3) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
 unit_cost numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX pos_ingredient_name_unique ON pos_ingredient(tenant_id, lower(name));

CREATE TABLE pos_stock_balance (
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 ingredient_id uuid NOT NULL,
 quantity numeric(14,3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id, branch_id, ingredient_id),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id),
 FOREIGN KEY (tenant_id, ingredient_id) REFERENCES pos_ingredient(tenant_id, id)
);

CREATE TABLE pos_stock_movement (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 ingredient_id uuid NOT NULL,
 movement_type varchar(32) NOT NULL CHECK (movement_type IN (
   'OPENING','PURCHASE_RECEIPT','MANUAL_RECEIPT','COUNT_CORRECTION','WASTE','SALE_CONSUMPTION','TRANSFER_IN','TRANSFER_OUT','REVERSAL'
 )),
 quantity numeric(14,3) NOT NULL CHECK (quantity <> 0),
 unit_cost numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
 reference_type varchar(40) NOT NULL,
 reference_id uuid NOT NULL,
 note varchar(500) NOT NULL DEFAULT '',
 created_by uuid NOT NULL REFERENCES owner_identity(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id),
 FOREIGN KEY (tenant_id, ingredient_id) REFERENCES pos_ingredient(tenant_id, id)
);
CREATE INDEX pos_stock_movement_history ON pos_stock_movement(tenant_id, branch_id, created_at DESC, id);
CREATE UNIQUE INDEX pos_stock_movement_reference_unique ON pos_stock_movement(
 tenant_id, branch_id, ingredient_id, movement_type, reference_type, reference_id
);

CREATE TABLE pos_recipe_component (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 item_id uuid NOT NULL,
 ingredient_id uuid NOT NULL,
 quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, item_id, ingredient_id),
 FOREIGN KEY (tenant_id, item_id) REFERENCES pos_item(tenant_id, id),
 FOREIGN KEY (tenant_id, ingredient_id) REFERENCES pos_ingredient(tenant_id, id)
);

ALTER TABLE pos_purchase_line ADD COLUMN ingredient_id uuid;
ALTER TABLE pos_purchase_line ADD CONSTRAINT pos_purchase_line_ingredient_fk
 FOREIGN KEY (tenant_id, ingredient_id) REFERENCES pos_ingredient(tenant_id, id);

DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['pos_ingredient','pos_stock_balance','pos_stock_movement','pos_recipe_component'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''texzora.tenant_id'',true),'''')::uuid)',tab);
 END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON pos_ingredient, pos_stock_balance TO texzora_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON pos_recipe_component TO texzora_runtime;
GRANT SELECT, INSERT ON pos_stock_movement TO texzora_runtime;
