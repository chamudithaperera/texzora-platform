package cloud.texzora.platform;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "tenant")
public class Tenant extends BaseEntity {
  public String restaurantName;
  public String restaurantType;
  public String email;
  public String phone;
  public String address;
  public String city;
  public String country;
  public String logoData;
  public String slug;
  public String ownerName;
  public String ownerEmail;
  public String ownerUsername;
  public String ownerPhone;
  public String status;
  public String provisioningStatus;
  @JsonIgnore public String idempotencyKey;
  @JsonIgnore public String requestHash;
}
