package cloud.texzora.platform;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class AuditService {
  private final AuditEventRepository events;

  public AuditService(AuditEventRepository e) {
    events = e;
  }

  public void record(String type, java.util.UUID tenant, String metadata) {
    var a = new AuditEvent();
    a.eventType = type;
    var auth = SecurityContextHolder.getContext().getAuthentication();
    a.actor = auth == null ? "system" : auth.getName();
    a.tenantId = tenant;
    a.result = "SUCCESS";
    a.metadata = metadata;
    events.save(a);
  }
}
