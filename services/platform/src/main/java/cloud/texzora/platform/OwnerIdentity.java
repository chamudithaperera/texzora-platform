package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="owner_identity")
public class OwnerIdentity extends BaseEntity {
 public String email;
 public String username;
 @JsonIgnore
 public String passwordHash;
 public String status;
}
