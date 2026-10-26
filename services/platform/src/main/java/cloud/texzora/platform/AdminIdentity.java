package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="admin_identity")
public class AdminIdentity extends BaseEntity {
 public String email;
 public String username;
 @JsonIgnore
 public String passwordHash;
 @JsonIgnore
 public String totpSecret;
 public String role;
 public boolean enabled;
 @JsonIgnore
 public long lastTotpStep;
}
