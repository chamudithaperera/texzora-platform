alter table pos_item
  add column medium_price numeric(14,2) check (medium_price between 0 and 99999999.99),
  add column large_price numeric(14,2) check (large_price between 0 and 99999999.99);
-- Historical sale lines remain unlabeled; new sales snapshot their selected size.
alter table pos_sale_line add column size varchar(7) check (size in ('REGULAR', 'MEDIUM', 'LARGE'));
