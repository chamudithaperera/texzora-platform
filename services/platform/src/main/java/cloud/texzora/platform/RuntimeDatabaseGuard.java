package cloud.texzora.platform;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Fail startup if deployment accidentally supplies owner/bypass credentials to the API. */
@Component
public class RuntimeDatabaseGuard implements InitializingBean {
  private final JdbcTemplate db;
  private final boolean required;
  public RuntimeDatabaseGuard(JdbcTemplate db,@Value("${texzora.require-restricted-runtime:false}") boolean required) {
    this.db=db;this.required=required;
  }
  @Override public void afterPropertiesSet() {
    if(!required)return;
    Boolean unsafe=db.queryForObject("select rolsuper or rolbypassrls or rolcreaterole from pg_roles where rolname=current_user",Boolean.class);
    Integer protectedTables=db.queryForObject("select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('pos_settings','pos_category','pos_item','pos_receipt_counter','pos_sale','pos_sale_line','pos_cash_payment','pos_workspace_state','pos_customer_group','pos_customer','pos_supplier','pos_purchase_counter','pos_purchase','pos_purchase_line','pos_ingredient','pos_stock_balance','pos_stock_movement','pos_recipe_component','pos_floor','pos_dining_table','pos_kitchen_ticket','pos_kitchen_ticket_line') and c.relrowsecurity and c.relforcerowsecurity and not pg_has_role(current_user,c.relowner,'MEMBER')",Integer.class);
    Boolean mutable=db.queryForObject("select has_table_privilege(current_user,'public.pos_sale','UPDATE,DELETE') or has_table_privilege(current_user,'public.pos_sale_line','UPDATE,DELETE') or has_table_privilege(current_user,'public.pos_cash_payment','UPDATE,DELETE') or has_table_privilege(current_user,'public.pos_stock_movement','UPDATE,DELETE') or has_table_privilege(current_user,'public.pos_kitchen_ticket_line','UPDATE,DELETE')",Boolean.class);
    if(!Boolean.FALSE.equals(unsafe)||protectedTables==null||protectedTables!=22||!Boolean.FALSE.equals(mutable))
      throw new IllegalStateException("The API requires a restricted non-owner runtime role and enforced POS row-level security.");
  }
}
