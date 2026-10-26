package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="one_time_token")
public class OneTimeToken extends BaseEntity {
 @JsonIgnore
 public String tokenHash;
 public java.util.UUID identityId;
 public String purpose;
 public java.time.Instant expiresAt;
 public boolean used;
}
