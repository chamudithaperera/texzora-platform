ALTER TABLE pos_sale ADD COLUMN customer_id uuid;
ALTER TABLE pos_sale ADD CONSTRAINT pos_sale_customer_fk
 FOREIGN KEY (tenant_id, customer_id) REFERENCES pos_customer(tenant_id, id);
CREATE INDEX pos_sale_customer_history ON pos_sale(tenant_id, customer_id, created_at DESC, id) WHERE customer_id IS NOT NULL;
