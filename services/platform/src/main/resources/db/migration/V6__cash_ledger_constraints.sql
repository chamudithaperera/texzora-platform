ALTER TABLE pos_sale ADD CONSTRAINT pos_sale_totals_match
 CHECK(subtotal>=0 AND tax>=0 AND service_charge>=0 AND total=subtotal+tax+service_charge);
ALTER TABLE pos_sale_line ADD CONSTRAINT pos_line_total_matches
 CHECK(line_total=unit_price*quantity);
ALTER TABLE pos_receipt_counter ADD CONSTRAINT pos_receipt_number_positive CHECK(next_number>0);
