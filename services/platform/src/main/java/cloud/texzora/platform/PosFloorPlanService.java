package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PosFloorPlanService {
  public record FloorInput(@NotBlank @Size(max=100) String name,@Min(0) int sortOrder,boolean active,@Min(0) long version) {}
  public enum TableStatus { AVAILABLE, OCCUPIED, RESERVED, OUT_OF_SERVICE }
  public record TableInput(@NotNull UUID floorId,@NotBlank @Size(max=100) String name,@Min(1) @Max(100) int capacity,
      @NotNull TableStatus status,boolean active,@Min(0) long version) {}

  private final PosAccess access; private final JdbcTemplate db; private final AuditService audit;
  public PosFloorPlanService(PosAccess access,JdbcTemplate db,AuditService audit) { this.access=access;this.db=db;this.audit=audit; }
  record Scope(Tenant tenant,OwnerIdentity owner) {}
  private Scope scope(HttpServletRequest request,String slug,String principal) {
    var tenant=access.tenant(request,slug);var owner=access.member(tenant,principal);
    db.queryForObject("select set_config('texzora.tenant_id',?,true)",String.class,tenant.id.toString());
    return new Scope(tenant,owner);
  }
  private void branch(UUID tenant,UUID branch) {
    Integer count=db.queryForObject("select count(*) from branch where tenant_id=? and id=?",Integer.class,tenant,branch);
    if(count==null||count!=1)throw new Problem(404,"Branch not found.");
  }
  private void floorExists(UUID tenant,UUID branch,UUID floor) {
    Integer count=db.queryForObject("select count(*) from pos_floor where tenant_id=? and branch_id=? and id=? and active",Integer.class,tenant,branch,floor);
    if(count==null||count!=1)throw new Problem(404,"Floor not found.");
  }
  private Map<String,Object> floor(UUID tenant,UUID branch,UUID id) {
    var rows=db.queryForList("select id,name,sort_order as \"sortOrder\",active,version from pos_floor where tenant_id=? and branch_id=? and id=?",tenant,branch,id);
    if(rows.size()!=1)throw new Problem(404,"Floor not found.");return rows.get(0);
  }
  private Map<String,Object> table(UUID tenant,UUID branch,UUID id) {
    var rows=db.queryForList("select t.id,t.floor_id as \"floorId\",f.name as floor,t.name,t.capacity,t.status,t.active,t.version " +
        "from pos_dining_table t join pos_floor f on f.tenant_id=t.tenant_id and f.id=t.floor_id " +
        "where t.tenant_id=? and t.branch_id=? and t.id=?",tenant,branch,id);
    if(rows.size()!=1)throw new Problem(404,"Dining table not found.");return rows.get(0);
  }
  public Object plan(HttpServletRequest request,String slug,String principal,UUID branch) {
    var scope=scope(request,slug,principal);branch(scope.tenant.id,branch);
    return Map.of(
        "floors",db.queryForList("select id,name,sort_order as \"sortOrder\",active,version from pos_floor where tenant_id=? and branch_id=? order by active desc,sort_order,lower(name),id",scope.tenant.id,branch),
        "tables",db.queryForList("select t.id,t.floor_id as \"floorId\",f.name as floor,t.name,t.capacity,t.status,t.active,t.version " +
            "from pos_dining_table t join pos_floor f on f.tenant_id=t.tenant_id and f.id=t.floor_id " +
            "where t.tenant_id=? and t.branch_id=? order by t.active desc,f.sort_order,lower(t.name),t.id",scope.tenant.id,branch));
  }
  public Object saveFloor(HttpServletRequest request,String slug,String principal,UUID branch,UUID id,FloorInput input) {
    var scope=scope(request,slug,principal);branch(scope.tenant.id,branch);
    if(id==null) { id=UUID.randomUUID();db.update("insert into pos_floor(id,tenant_id,branch_id,name,sort_order,active) values (?,?,?,?,?,?)",
        id,scope.tenant.id,branch,input.name.trim(),input.sortOrder,input.active); }
    else if(db.update("update pos_floor set name=?,sort_order=?,active=?,version=version+1,updated_at=now() " +
        "where tenant_id=? and branch_id=? and id=? and version=?",input.name.trim(),input.sortOrder,input.active,scope.tenant.id,branch,id,input.version)!=1)
      throw new Problem(409,"Floor changed or is unavailable. Reload and try again.");
    audit.record("POS Floor Updated",scope.tenant.id,id.toString());return floor(scope.tenant.id,branch,id);
  }
  public Object saveTable(HttpServletRequest request,String slug,String principal,UUID branch,UUID id,TableInput input) {
    var scope=scope(request,slug,principal);branch(scope.tenant.id,branch);floorExists(scope.tenant.id,branch,input.floorId);
    if(id==null) { id=UUID.randomUUID();db.update("insert into pos_dining_table(id,tenant_id,branch_id,floor_id,name,capacity,status,active) values (?,?,?,?,?,?,?,?)",
        id,scope.tenant.id,branch,input.floorId,input.name.trim(),input.capacity,input.status.name(),input.active); }
    else if(db.update("update pos_dining_table set floor_id=?,name=?,capacity=?,status=?,active=?,version=version+1,updated_at=now() " +
        "where tenant_id=? and branch_id=? and id=? and version=?",input.floorId,input.name.trim(),input.capacity,input.status.name(),input.active,scope.tenant.id,branch,id,input.version)!=1)
      throw new Problem(409,"Dining table changed or is unavailable. Reload and try again.");
    audit.record("POS Dining Table Updated",scope.tenant.id,id.toString());return table(scope.tenant.id,branch,id);
  }
}
