package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PosPurchasingService {
  public record SupplierInput(
      @NotBlank @Size(max=160) String name,
      @Size(max=160) String contactPerson,
      @Email @Size(max=254) String email,
      @Size(max=40) String phone,
      @Size(max=500) String address,
      @Size(max=80) String taxNumber,
      @Size(max=1000) String notes,
      boolean active,
      @Min(0) long version) {}

  public record PurchaseLineInput(
      UUID itemId,
      UUID ingredientId,
      @NotBlank @Size(max=200) String description,
      @NotNull @DecimalMin("0.001") @DecimalMax("99999999999.999") @Digits(integer=11, fraction=3) BigDecimal quantity,
      @NotNull @DecimalMin("0") @DecimalMax("999999999999.99") @Digits(integer=12, fraction=2) BigDecimal unitCost) {}

  public record PurchaseInput(
      @NotNull UUID supplierId,
      @NotNull LocalDate orderDate,
      LocalDate expectedDate,
      @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3, fraction=2) BigDecimal taxRate,
      @Size(max=1000) String notes,
      @NotEmpty @Size(max=200) List<@Valid PurchaseLineInput> lines) {}

  private final PosAccess access;
  private final JdbcTemplate db;
  private final AuditService audit;

  public PosPurchasingService(PosAccess access, JdbcTemplate db, AuditService audit) {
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

  private static String clean(String value) {
    if (value == null) return null;
    String normalized = value.trim();
    return normalized.isEmpty() ? null : normalized;
  }

  private Map<String, Object> supplier(UUID tenant, UUID id) {
    var rows = db.queryForList("select id,name,contact_person as \"contactPerson\",email,phone,address," +
        "tax_number as \"taxNumber\",notes,active,version,created_at as \"createdAt\",updated_at as \"updatedAt\" " +
        "from pos_supplier where tenant_id=? and id=?", tenant, id);
    if (rows.size() != 1) throw new Problem(404, "Supplier not found.");
    return rows.get(0);
  }

  private Map<String, Object> purchase(UUID tenant, UUID branch, UUID id) {
    var rows = db.queryForList("select p.id,concat('PO-',lpad(p.purchase_number::text,6,'0')) as number," +
        "p.supplier_id as \"supplierId\",s.name as supplier,p.status,p.order_date as \"orderDate\"," +
        "p.expected_date as \"expectedDate\",p.subtotal::text as subtotal,p.tax_rate::text as \"taxRate\"," +
        "p.tax::text as tax,p.total::text as total,p.notes,p.version,p.created_at as \"createdAt\"," +
        "count(l.id)::int as \"itemCount\" from pos_purchase p join pos_supplier s " +
        "on s.tenant_id=p.tenant_id and s.id=p.supplier_id left join pos_purchase_line l " +
        "on l.tenant_id=p.tenant_id and l.purchase_id=p.id where p.tenant_id=? and p.branch_id=? and p.id=? " +
        "group by p.id,s.name", tenant, branch, id);
    if (rows.size() != 1) throw new Problem(404, "Purchase order not found.");
    var purchase = new LinkedHashMap<>(rows.get(0));
    purchase.put("lines", db.queryForList("select id,item_id as \"itemId\",ingredient_id as \"ingredientId\",description,quantity::text as quantity," +
        "received_quantity::text as \"receivedQuantity\",unit_cost::text as \"unitCost\",line_total::text as \"lineTotal\" " +
        "from pos_purchase_line where tenant_id=? and purchase_id=? order by id", tenant, id));
    return purchase;
  }

  public Object suppliers(HttpServletRequest request, String slug, String principal) {
    var scope = scope(request, slug, principal);
    return Map.of("items", db.queryForList("select id,name,contact_person as \"contactPerson\",email,phone,address," +
        "tax_number as \"taxNumber\",notes,active,version,created_at as \"createdAt\",updated_at as \"updatedAt\" " +
        "from pos_supplier where tenant_id=? order by active desc,lower(name),id", scope.tenant.id));
  }

  public Object saveSupplier(HttpServletRequest request, String slug, String principal, UUID id, SupplierInput input) {
    var scope = scope(request, slug, principal);
    String email = clean(input.email);
    if (id == null) {
      id = UUID.randomUUID();
      db.update("insert into pos_supplier(id,tenant_id,name,contact_person,email,phone,address,tax_number,notes,active) " +
              "values (?,?,?,?,?,?,?,?,?,?)", id, scope.tenant.id, input.name.trim(), clean(input.contactPerson),
          email == null ? null : email.toLowerCase(Locale.ROOT), clean(input.phone),
          Optional.ofNullable(clean(input.address)).orElse(""), clean(input.taxNumber),
          Optional.ofNullable(clean(input.notes)).orElse(""), input.active);
    } else if (db.update("update pos_supplier set name=?,contact_person=?,email=?,phone=?,address=?,tax_number=?,notes=?," +
            "active=?,version=version+1,updated_at=now() where tenant_id=? and id=? and version=?",
        input.name.trim(), clean(input.contactPerson), email == null ? null : email.toLowerCase(Locale.ROOT),
        clean(input.phone), Optional.ofNullable(clean(input.address)).orElse(""), clean(input.taxNumber),
        Optional.ofNullable(clean(input.notes)).orElse(""), input.active, scope.tenant.id, id, input.version) != 1) {
      throw new Problem(409, "Supplier changed or is unavailable. Reload and try again.");
    }
    audit.record("POS Supplier Updated", scope.tenant.id, id.toString());
    return supplier(scope.tenant.id, id);
  }

  public Object list(HttpServletRequest request, String slug, String principal, UUID branch) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    return Map.of("items", db.queryForList("select p.id,concat('PO-',lpad(p.purchase_number::text,6,'0')) as number," +
        "p.supplier_id as \"supplierId\",s.name as supplier,p.status,p.order_date as \"orderDate\"," +
        "p.expected_date as \"expectedDate\",p.total::text as total,p.version,p.created_at as \"createdAt\"," +
        "count(l.id)::int as \"itemCount\" from pos_purchase p join pos_supplier s " +
        "on s.tenant_id=p.tenant_id and s.id=p.supplier_id left join pos_purchase_line l " +
        "on l.tenant_id=p.tenant_id and l.purchase_id=p.id where p.tenant_id=? and p.branch_id=? " +
        "group by p.id,s.name order by p.created_at desc,p.id desc limit 1000", scope.tenant.id, branch));
  }

  public Object create(HttpServletRequest request, String slug, String principal, UUID branch, PurchaseInput input) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    if (input.expectedDate != null && input.expectedDate.isBefore(input.orderDate))
      throw new Problem(400, "Expected date cannot be before the order date.");
    Integer supplier = db.queryForObject("select count(*) from pos_supplier where tenant_id=? and id=? and active",
        Integer.class, scope.tenant.id, input.supplierId);
    if (supplier == null || supplier != 1) throw new Problem(404, "Supplier not found.");
    db.update("insert into pos_purchase_counter(tenant_id,branch_id) values (?,?) on conflict do nothing", scope.tenant.id, branch);
    long number = db.queryForObject("select next_number from pos_purchase_counter where tenant_id=? and branch_id=? for update",
        Long.class, scope.tenant.id, branch);
    BigDecimal subtotal = BigDecimal.ZERO;
    var lines = new ArrayList<Map<String, Object>>();
    for (var line : input.lines) {
      if (line.itemId != null) {
        Integer found = db.queryForObject("select count(*) from pos_item where tenant_id=? and id=?", Integer.class, scope.tenant.id, line.itemId);
        if (found == null || found != 1) throw new Problem(404, "Purchase item not found.");
      }
      if (line.ingredientId != null) {
        Integer found = db.queryForObject("select count(*) from pos_ingredient where tenant_id=? and id=? and active", Integer.class,
            scope.tenant.id, line.ingredientId);
        if (found == null || found != 1) throw new Problem(404, "Purchase ingredient not found.");
      }
      BigDecimal lineTotal = line.quantity.multiply(line.unitCost).setScale(2, RoundingMode.HALF_UP);
      subtotal = subtotal.add(lineTotal);
      lines.add(Map.of("input", line, "total", lineTotal));
    }
    subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
    BigDecimal tax = subtotal.multiply(input.taxRate).movePointLeft(2).setScale(2, RoundingMode.HALF_UP);
    BigDecimal total = subtotal.add(tax);
    UUID id = UUID.randomUUID();
    db.update("insert into pos_purchase(id,tenant_id,branch_id,supplier_id,purchase_number,status,order_date,expected_date," +
            "subtotal,tax_rate,tax,total,notes,created_by) values (?,?,?,?,?,'ORDERED',?,?,?,?,?,?,?,?)",
        id, scope.tenant.id, branch, input.supplierId, number, input.orderDate, input.expectedDate,
        subtotal, input.taxRate, tax, total, Optional.ofNullable(clean(input.notes)).orElse(""), scope.owner.id);
    for (var value : lines) {
      var line = (PurchaseLineInput) value.get("input");
      db.update("insert into pos_purchase_line(id,tenant_id,purchase_id,item_id,ingredient_id,description,quantity,unit_cost,line_total) " +
              "values (?,?,?,?,?,?,?,?,?)", UUID.randomUUID(), scope.tenant.id, id, line.itemId, line.ingredientId,
          line.description.trim(), line.quantity, line.unitCost, value.get("total"));
    }
    db.update("update pos_purchase_counter set next_number=next_number+1 where tenant_id=? and branch_id=?", scope.tenant.id, branch);
    audit.record("POS Purchase Ordered", scope.tenant.id, id.toString());
    return purchase(scope.tenant.id, branch, id);
  }

  public Object receive(HttpServletRequest request, String slug, String principal, UUID branch, UUID id) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    if (db.update("update pos_purchase set status='RECEIVED',version=version+1,updated_at=now() " +
        "where tenant_id=? and branch_id=? and id=? and status='ORDERED'", scope.tenant.id, branch, id) != 1)
      throw new Problem(409, "Purchase order is unavailable or is no longer open.");
    db.update("update pos_purchase_line set received_quantity=quantity where tenant_id=? and purchase_id=?", scope.tenant.id, id);
    var stockLines = db.queryForList("select ingredient_id,sum(quantity) as quantity," +
        "round(sum(quantity*unit_cost)/sum(quantity),2) as unit_cost from pos_purchase_line " +
        "where tenant_id=? and purchase_id=? and ingredient_id is not null group by ingredient_id", scope.tenant.id, id);
    for (var line : stockLines) {
      UUID ingredient = (UUID) line.get("ingredient_id");
      BigDecimal quantity = (BigDecimal) line.get("quantity");
      BigDecimal unitCost = (BigDecimal) line.get("unit_cost");
      db.update("insert into pos_stock_balance(tenant_id,branch_id,ingredient_id) values (?,?,?) on conflict do nothing",
          scope.tenant.id, branch, ingredient);
      db.update("update pos_stock_balance set quantity=quantity+?,version=version+1,updated_at=now() " +
          "where tenant_id=? and branch_id=? and ingredient_id=?", quantity, scope.tenant.id, branch, ingredient);
      db.update("insert into pos_stock_movement(id,tenant_id,branch_id,ingredient_id,movement_type,quantity,unit_cost," +
              "reference_type,reference_id,note,created_by) values (?,?,?,?,'PURCHASE_RECEIPT',?,?,'PURCHASE',?,'',?)",
          UUID.randomUUID(), scope.tenant.id, branch, ingredient, quantity, unitCost, id, scope.owner.id);
    }
    audit.record("POS Purchase Received", scope.tenant.id, id.toString());
    return purchase(scope.tenant.id, branch, id);
  }

  public Object cancel(HttpServletRequest request, String slug, String principal, UUID branch, UUID id) {
    var scope = scope(request, slug, principal); branch(scope.tenant.id, branch);
    if (db.update("update pos_purchase set status='CANCELLED',version=version+1,updated_at=now() " +
        "where tenant_id=? and branch_id=? and id=? and status='ORDERED'", scope.tenant.id, branch, id) != 1)
      throw new Problem(409, "Purchase order is unavailable or is no longer open.");
    audit.record("POS Purchase Cancelled", scope.tenant.id, id.toString());
    return purchase(scope.tenant.id, branch, id);
  }
}
