package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="audit_event")
public class AuditEvent extends BaseEntity {
 public String eventType;
 public String actor;
 public java.util.UUID tenantId;
 public String result;
 public String metadata;
}
