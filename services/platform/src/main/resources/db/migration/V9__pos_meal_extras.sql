alter table pos_item add column add_ons jsonb not null default '[]'::jsonb check (jsonb_typeof(add_ons) = 'array');
alter table pos_sale_line
  add column base_unit_price numeric(14,2) check (base_unit_price >= 0),
  add column add_ons jsonb not null default '[]'::jsonb check (jsonb_typeof(add_ons) = 'array');
