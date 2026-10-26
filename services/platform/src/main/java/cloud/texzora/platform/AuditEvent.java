package cloud.texzora.platform;

import jakarta.persistence.*;

@Entity
@Table(name = "audit_event")
public class AuditEvent extends BaseEntity {
  public String eventType;
  public String actor;
  public java.util.UUID tenantId;
  public String result;
  public String metadata;
}
