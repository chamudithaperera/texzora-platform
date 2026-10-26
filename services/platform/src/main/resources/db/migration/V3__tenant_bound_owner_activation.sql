ALTER TABLE one_time_token ADD COLUMN tenant_id uuid REFERENCES tenant(id);

-- Only a single unambiguous owner membership may establish a legacy token's tenant.
UPDATE one_time_token t
SET tenant_id = (
  SELECT m.tenant_id FROM owner_membership m
  WHERE m.owner_id = t.identity_id AND m.role = 'OWNER'
)
WHERE t.purpose = 'OWNER_ACTIVATION'
  AND (SELECT count(*) FROM owner_membership m WHERE m.owner_id = t.identity_id AND m.role = 'OWNER') = 1;

UPDATE one_time_token SET used = true
WHERE purpose = 'OWNER_ACTIVATION' AND tenant_id IS NULL;

ALTER TABLE one_time_token ADD CONSTRAINT owner_activation_tenant
  CHECK (purpose <> 'OWNER_ACTIVATION' OR used OR tenant_id IS NOT NULL);
CREATE INDEX owner_activation_identity_idx ON one_time_token(identity_id, purpose) WHERE used = false;
