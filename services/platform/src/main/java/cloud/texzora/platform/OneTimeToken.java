package cloud.texzora.platform;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "one_time_token")
public class OneTimeToken extends BaseEntity {
  @JsonIgnore public String tokenHash;
  public java.util.UUID identityId;
  public java.util.UUID tenantId;
  public String purpose;
  public java.time.Instant expiresAt;
  public boolean used;
}
