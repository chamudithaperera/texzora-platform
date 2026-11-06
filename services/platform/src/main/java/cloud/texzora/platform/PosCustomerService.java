package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PosCustomerService {
  public record CustomerInput(
      @NotBlank @Size(max=160) String name,
      @Email @Size(max=254) String email,
      @Size(max=40) String phone,
      @Size(max=500) String address,
      @Size(max=1000) String notes,
      UUID groupId,
      boolean active,
      @Min(0) long version) {}

  public record GroupInput(
      @NotBlank @Size(max=100) String name,
      @Size(max=500) String description,
      @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3, fraction=2) BigDecimal discountRate,
      boolean active,
      @Min(0) long version) {}

  private final PosAccess access;
  private final JdbcTemplate db;
  private final AuditService audit;

  public PosCustomerService(PosAccess access, JdbcTemplate db, AuditService audit) {
    this.access = access;
    this.db = db;
    this.audit = audit;
  }

  private Tenant scope(HttpServletRequest request, String slug, String principal) {
    var tenant = access.tenant(request, slug);
    access.member(tenant, principal);
    db.queryForObject("select set_config('texzora.tenant_id',?,true)", String.class, tenant.id.toString());
    return tenant;
  }

  private static String clean(String value) {
    if (value == null) return null;
    String normalized = value.trim();
    return normalized.isEmpty() ? null : normalized;
  }

  private Map<String, Object> customer(UUID tenant, UUID id) {
    var rows = db.queryForList(
        "select c.id,c.name,c.email,c.phone,c.address,c.notes,c.active,c.version," +
            "c.visit_count as visits,c.lifetime_spend::text as spent,c.last_visit_at as \"lastVisitAt\"," +
            "c.created_at as \"createdAt\",c.updated_at as \"updatedAt\",c.group_id as \"groupId\"," +
            "g.name as \"groupName\" from pos_customer c left join pos_customer_group g " +
            "on g.tenant_id=c.tenant_id and g.id=c.group_id where c.tenant_id=? and c.id=?",
        tenant, id);
    if (rows.size() != 1) throw new Problem(404, "Customer not found.");
    return rows.get(0);
  }

  private Map<String, Object> group(UUID tenant, UUID id) {
    var rows = db.queryForList(
        "select id,name,description,discount_rate::text as \"discountRate\",active,version," +
            "created_at as \"createdAt\",updated_at as \"updatedAt\" " +
            "from pos_customer_group where tenant_id=? and id=?", tenant, id);
    if (rows.size() != 1) throw new Problem(404, "Customer group not found.");
    return rows.get(0);
  }

  private void groupExists(UUID tenant, UUID id) {
    if (id == null) return;
    Integer count = db.queryForObject(
        "select count(*) from pos_customer_group where tenant_id=? and id=? and active",
        Integer.class, tenant, id);
    if (count == null || count != 1) throw new Problem(404, "Customer group not found.");
  }

  public Object list(HttpServletRequest request, String slug, String principal) {
    var tenant = scope(request, slug, principal);
    return Map.of("items", db.queryForList(
        "select c.id,c.name,c.email,c.phone,c.address,c.notes,c.active,c.version," +
            "c.visit_count as visits,c.lifetime_spend::text as spent,c.last_visit_at as \"lastVisitAt\"," +
            "c.created_at as \"createdAt\",c.updated_at as \"updatedAt\",c.group_id as \"groupId\"," +
            "g.name as \"groupName\" from pos_customer c left join pos_customer_group g " +
            "on g.tenant_id=c.tenant_id and g.id=c.group_id where c.tenant_id=? " +
            "order by c.active desc,lower(c.name),c.id limit 1000", tenant.id));
  }

  public Object groups(HttpServletRequest request, String slug, String principal) {
    var tenant = scope(request, slug, principal);
    return Map.of("items", db.queryForList(
        "select id,name,description,discount_rate::text as \"discountRate\",active,version," +
            "created_at as \"createdAt\",updated_at as \"updatedAt\" " +
            "from pos_customer_group where tenant_id=? order by active desc,lower(name),id", tenant.id));
  }

  public Object saveCustomer(HttpServletRequest request, String slug, String principal,
      UUID id, CustomerInput input) {
    var tenant = scope(request, slug, principal);
    groupExists(tenant.id, input.groupId);
    String email = clean(input.email);
    String phone = clean(input.phone);
    String address = Optional.ofNullable(clean(input.address)).orElse("");
    String notes = Optional.ofNullable(clean(input.notes)).orElse("");
    if (id == null) {
      id = UUID.randomUUID();
      db.update("insert into pos_customer(id,tenant_id,group_id,name,email,phone,address,notes,active) " +
              "values (?,?,?,?,?,?,?,?,?)", id, tenant.id, input.groupId, input.name.trim(),
          email == null ? null : email.toLowerCase(Locale.ROOT), phone, address, notes, input.active);
    } else if (db.update(
        "update pos_customer set group_id=?,name=?,email=?,phone=?,address=?,notes=?,active=?," +
            "version=version+1,updated_at=now() where tenant_id=? and id=? and version=?",
        input.groupId, input.name.trim(), email == null ? null : email.toLowerCase(Locale.ROOT),
        phone, address, notes, input.active, tenant.id, id, input.version) != 1) {
      throw new Problem(409, "Customer changed or is unavailable. Reload and try again.");
    }
    audit.record("POS Customer Updated", tenant.id, id.toString());
    return customer(tenant.id, id);
  }

  public Object saveGroup(HttpServletRequest request, String slug, String principal,
      UUID id, GroupInput input) {
    var tenant = scope(request, slug, principal);
    String description = Optional.ofNullable(clean(input.description)).orElse("");
    if (id == null) {
      id = UUID.randomUUID();
      db.update("insert into pos_customer_group(id,tenant_id,name,description,discount_rate,active) " +
              "values (?,?,?,?,?,?)", id, tenant.id, input.name.trim(), description,
          input.discountRate, input.active);
    } else if (db.update(
        "update pos_customer_group set name=?,description=?,discount_rate=?,active=?," +
            "version=version+1,updated_at=now() where tenant_id=? and id=? and version=?",
        input.name.trim(), description, input.discountRate, input.active,
        tenant.id, id, input.version) != 1) {
      throw new Problem(409, "Customer group changed or is unavailable. Reload and try again.");
    }
    audit.record("POS Customer Group Updated", tenant.id, id.toString());
    return group(tenant.id, id);
  }
}
