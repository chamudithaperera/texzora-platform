-- Transitional persistence for the restaurant operational workspaces that
-- predate their dedicated ledgers. Financial sales remain in the immutable
-- V5 sale/payment tables; this store is only for editable branch workspace
-- data such as tables, kitchen tickets and master-data drafts.
CREATE TABLE pos_workspace_state (
 tenant_id uuid NOT NULL,
 branch_id uuid NOT NULL,
 namespace varchar(32) NOT NULL CHECK (namespace IN (
   'tables', 'tickets', 'ingredients', 'purchases', 'customers', 'staff'
 )),
 version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
 payload jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(payload) = 'array'),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id, branch_id, namespace),
 FOREIGN KEY (tenant_id, branch_id) REFERENCES branch(tenant_id, id)
);

CREATE INDEX pos_workspace_state_updated
  ON pos_workspace_state(tenant_id, branch_id, updated_at DESC);

ALTER TABLE pos_workspace_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE pos_workspace_state FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON pos_workspace_state
 USING (tenant_id = nullif(current_setting('texzora.tenant_id', true), '')::uuid)
 WITH CHECK (tenant_id = nullif(current_setting('texzora.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE ON pos_workspace_state TO texzora_runtime;
