ALTER TABLE plan ADD COLUMN billing_period text CHECK (billing_period IN ('TRIAL','MONTHLY','ANNUAL'));
ALTER TABLE plan ADD COLUMN catalog_key text UNIQUE;

-- Preserve every existing plan and subscription. New paid amounts remain unspecified/private.
INSERT INTO plan (id,created_at,name,monthly_price,annual_price,features,branch_limit,user_limit,terminal_limit,status,display_order,public_visible,price_published,billing_period,catalog_key)
SELECT gen_random_uuid(),now(),name,CASE WHEN period='TRIAL' THEN 0 ELSE NULL END,NULL,
       'Restaurant POS',1,3,1,'ACTIVE',sort,false,false,period,key
FROM (VALUES
 ('Free Trial','TRIAL',0,'restaurant-trial'),
 ('Basic','MONTHLY',1,'restaurant-basic-monthly'),
 ('Standard','MONTHLY',2,'restaurant-standard-monthly'),
 ('Pro','MONTHLY',3,'restaurant-pro-monthly'),
 ('Basic','ANNUAL',4,'restaurant-basic-yearly'),
 ('Standard','ANNUAL',5,'restaurant-standard-yearly'),
 ('Pro','ANNUAL',6,'restaurant-pro-yearly')
) AS catalog(name,period,sort,key);
