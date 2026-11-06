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
public class PosKitchenService {
  public enum TicketStatus { NEW, PREPARING, READY, COMPLETED }
  public record TransitionInput(@NotNull TicketStatus status,@Min(0) long version) {}
  private final PosAccess access;private final JdbcTemplate db;private final AuditService audit;
  public PosKitchenService(PosAccess access,JdbcTemplate db,AuditService audit){this.access=access;this.db=db;this.audit=audit;}
  private Tenant scope(HttpServletRequest request,String slug,String principal){
    var tenant=access.tenant(request,slug);access.member(tenant,principal);
    db.queryForObject("select set_config('texzora.tenant_id',?,true)",String.class,tenant.id.toString());return tenant;
  }
  private void branch(UUID tenant,UUID branch){
    Integer count=db.queryForObject("select count(*) from branch where tenant_id=? and id=?",Integer.class,tenant,branch);
    if(count==null||count!=1)throw new Problem(404,"Branch not found.");
  }
  private Map<String,Object> ticket(UUID tenant,UUID branch,UUID id){
    var rows=db.queryForList("select id,concat('KOT-',lpad(ticket_number::text,6,'0')) as number,table_name as \"tableName\","+
        "order_type as \"orderType\",station,status,version,created_at as \"createdAt\",started_at as \"startedAt\","+
        "ready_at as \"readyAt\",completed_at as \"completedAt\" from pos_kitchen_ticket where tenant_id=? and branch_id=? and id=?",tenant,branch,id);
    if(rows.size()!=1)throw new Problem(404,"Kitchen ticket not found.");
    var result=new LinkedHashMap<>(rows.get(0));
    result.put("lines",db.queryForList("select id,name,quantity,note from pos_kitchen_ticket_line where tenant_id=? and ticket_id=? order by id",tenant,id));
    return result;
  }
  public Object list(HttpServletRequest request,String slug,String principal,UUID branch){
    var tenant=scope(request,slug,principal);branch(tenant.id,branch);
    var rows=db.queryForList("select id from pos_kitchen_ticket where tenant_id=? and branch_id=? and status in ('NEW','PREPARING','READY') order by created_at,id",tenant.id,branch);
    return Map.of("items",rows.stream().map(row->ticket(tenant.id,branch,(UUID)row.get("id"))).toList());
  }
  public Object transition(HttpServletRequest request,String slug,String principal,UUID branch,UUID id,TransitionInput input){
    var tenant=scope(request,slug,principal);branch(tenant.id,branch);
    var current=ticket(tenant.id,branch,id);String from=(String)current.get("status");String to=input.status.name();
    boolean allowed=(from.equals("NEW")&&to.equals("PREPARING"))||(from.equals("PREPARING")&&to.equals("READY"))||(from.equals("READY")&&to.equals("COMPLETED"));
    if(!allowed)throw new Problem(409,"Kitchen ticket cannot move to that stage.");
    String timestamp=switch(input.status){case PREPARING->"started_at";case READY->"ready_at";case COMPLETED->"completed_at";default->null;};
    if(db.update("update pos_kitchen_ticket set status=?,version=version+1,"+timestamp+"=now() where tenant_id=? and branch_id=? and id=? and version=?",
        to,tenant.id,branch,id,input.version)!=1)throw new Problem(409,"Kitchen ticket changed. Reload the board and try again.");
    audit.record("POS Kitchen Ticket Updated",tenant.id,id+":"+to);return ticket(tenant.id,branch,id);
  }
}
