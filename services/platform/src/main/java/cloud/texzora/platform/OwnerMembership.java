package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="owner_membership")
public class OwnerMembership extends BaseEntity {
 public java.util.UUID tenantId;
 public java.util.UUID ownerId;
 public String role;
}
