package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="branch")
public class Branch extends BaseEntity {
 public java.util.UUID tenantId;
 public String name;
 public String address;
}
