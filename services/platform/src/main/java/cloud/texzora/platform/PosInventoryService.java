package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.*;
import java.math.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PosInventoryService {
  public record IngredientInput(
      @NotBlank @Size(max=160) String name,
      @NotBlank @Size(max=100) String category,
      @NotBlank @Size(max=20) String unit,
      @NotNull @DecimalMin("0") @Digits(integer=11, fraction=3) BigDecimal reorderLevel,
      @NotNull @DecimalMin("0") @Digits(integer=12, fraction=2) BigDecimal unitCost,
      @NotNull @DecimalMin("0") @Digits(integer=11, fraction=3) BigDecimal initialQuantity,
      boolean active,
      @Min(0) long version) {}

  public enum AdjustmentReason { MANUAL_RECEIPT, COUNT_CORRECTION, WASTE }
  public record AdjustmentInput(
      @NotNull @DecimalMin("-99999999999.999") @DecimalMax("99999999999.999") @Digits(integer=11, fraction=3) BigDecimal quantity,
      @NotNull AdjustmentReason reason,
      @Size(max=500) String note) {}

  private final PosAccess access;
  private final JdbcTemplate db;
  private final AuditService audit;

  public PosInventoryService(PosAccess access, JdbcTemplate db, AuditService audit) {
    this.access = access;
    this.db = db;
    this.audit = audit;
  }

  record Scope(Tenant tenant, OwnerIdentity owner) {}

  private Scope scope(HttpServletRequest request, String slug, String principal) {
    var tenant = access.tenant(request, slug);
    var owner = access.member(tenant, principal);
    db.queryForObject("select set_config('texzora.tenant_id',?,true)", String.class, tenant.id.toString());
    return new Scope(tenant, owner);
  }

  private void branch(UUID tenant, UUID branch) {
    Integer count = db.queryForObject("select count(*) from branch where tenant_id=? and id=?", Integer.class, tenant, branch);
    if (count == null || count != 1) throw new Problem(404, "Branch not found.");
  }

  private Map<String, Object> ingredient(UUID tenant, UUID branch, UUID id) {
    var rows = db.queryForList("select i.id,i.name,i.category,i.unit,i.reorder_level::text as \"reorderLevel\"," +
        "i.unit_cost::text as \"unitCost\",i.active,i.version,coalesce(b.quantity,0)::text as quantity," +
        "coalesce(b.version,0) as \"stockVersion\",i.created_at as \"createdAt\",i.updated_at as \"updatedAt\" " +
        "from pos_ingredient i left join pos_stock_balance b on b.tenant_id=i.tenant_id and b.ingredient_id=i.id " +
        "and b.branch_id=? where i.tenant_id=? and i.id=?", branch, tenant, id);
    if (rows.size() != 1) throw new Problem(404, "Ingredient not found.");
    return rows.get(0);
  }

  public Object list(HttpServletRequest request, String slug, String principal, UUID branch) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    return Map.of("items", db.queryForList("select i.id,i.name,i.category,i.unit,i.reorder_level::text as \"reorderLevel\"," +
        "i.unit_cost::text as \"unitCost\",i.active,i.version,coalesce(b.quantity,0)::text as quantity," +
        "coalesce(b.version,0) as \"stockVersion\" from pos_ingredient i left join pos_stock_balance b " +
        "on b.tenant_id=i.tenant_id and b.ingredient_id=i.id and b.branch_id=? where i.tenant_id=? " +
        "order by i.active desc,lower(i.name),i.id", branch, scope.tenant.id));
  }

  public Object create(HttpServletRequest request, String slug, String principal, UUID branch, IngredientInput input) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    UUID id = UUID.randomUUID();
    db.update("insert into pos_ingredient(id,tenant_id,name,category,unit,reorder_level,unit_cost,active) " +
            "values (?,?,?,?,?,?,?,?)", id, scope.tenant.id, input.name.trim(), input.category.trim(),
        input.unit.trim(), input.reorderLevel, input.unitCost, input.active);
    db.update("insert into pos_stock_balance(tenant_id,branch_id,ingredient_id,quantity) values (?,?,?,?)",
        scope.tenant.id, branch, id, input.initialQuantity);
    if (input.initialQuantity.signum() > 0) {
      db.update("insert into pos_stock_movement(id,tenant_id,branch_id,ingredient_id,movement_type,quantity,unit_cost," +
              "reference_type,reference_id,note,created_by) values (?,?,?,?,'OPENING',?,?, 'INGREDIENT',?,'Opening balance',?)",
          UUID.randomUUID(), scope.tenant.id, branch, id, input.initialQuantity, input.unitCost, id, scope.owner.id);
    }
    audit.record("POS Ingredient Created", scope.tenant.id, id.toString());
    return ingredient(scope.tenant.id, branch, id);
  }

  public Object update(HttpServletRequest request, String slug, String principal, UUID branch, UUID id, IngredientInput input) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    if (db.update("update pos_ingredient set name=?,category=?,unit=?,reorder_level=?,unit_cost=?,active=?," +
            "version=version+1,updated_at=now() where tenant_id=? and id=? and version=?",
        input.name.trim(), input.category.trim(), input.unit.trim(), input.reorderLevel, input.unitCost,
        input.active, scope.tenant.id, id, input.version) != 1)
      throw new Problem(409, "Ingredient changed or is unavailable. Reload and try again.");
    audit.record("POS Ingredient Updated", scope.tenant.id, id.toString());
    return ingredient(scope.tenant.id, branch, id);
  }

  public Object adjust(HttpServletRequest request, String slug, String principal, UUID branch, UUID id, AdjustmentInput input) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    if (input.quantity.signum() == 0) throw new Problem(400, "Stock adjustment cannot be zero.");
    if (input.reason == AdjustmentReason.WASTE && input.quantity.signum() > 0)
      throw new Problem(400, "Waste must reduce stock.");
    Integer exists = db.queryForObject("select count(*) from pos_ingredient where tenant_id=? and id=? and active",
        Integer.class, scope.tenant.id, id);
    if (exists == null || exists != 1) throw new Problem(404, "Ingredient not found.");
    db.update("insert into pos_stock_balance(tenant_id,branch_id,ingredient_id) values (?,?,?) on conflict do nothing",
        scope.tenant.id, branch, id);
    int changed = db.update("update pos_stock_balance set quantity=quantity+?,version=version+1,updated_at=now() " +
        "where tenant_id=? and branch_id=? and ingredient_id=? and quantity+?>=0",
        input.quantity, scope.tenant.id, branch, id, input.quantity);
    if (changed != 1) throw new Problem(409, "Stock cannot be reduced below zero.");
    BigDecimal cost = db.queryForObject("select unit_cost from pos_ingredient where tenant_id=? and id=?", BigDecimal.class, scope.tenant.id, id);
    UUID reference = UUID.randomUUID();
    db.update("insert into pos_stock_movement(id,tenant_id,branch_id,ingredient_id,movement_type,quantity,unit_cost," +
            "reference_type,reference_id,note,created_by) values (?,?,?,?,?,?,?,?,?,?,?)",
        UUID.randomUUID(), scope.tenant.id, branch, id, input.reason.name(), input.quantity, cost,
        "MANUAL_ADJUSTMENT", reference, input.note == null ? "" : input.note.trim(), scope.owner.id);
    audit.record("POS Stock Adjusted", scope.tenant.id, id + ":" + input.quantity);
    return ingredient(scope.tenant.id, branch, id);
  }

  public Object movements(HttpServletRequest request, String slug, String principal, UUID branch) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    return Map.of("items", db.queryForList("select m.id,m.ingredient_id as \"ingredientId\",i.name as ingredient," +
        "m.movement_type as type,m.quantity::text as quantity,m.unit_cost::text as \"unitCost\",m.reference_type as \"referenceType\"," +
        "m.reference_id as \"referenceId\",m.note,m.created_at as \"createdAt\" from pos_stock_movement m join pos_ingredient i " +
        "on i.tenant_id=m.tenant_id and i.id=m.ingredient_id where m.tenant_id=? and m.branch_id=? " +
        "order by m.created_at desc,m.id desc limit 1000", scope.tenant.id, branch));
  }
}
