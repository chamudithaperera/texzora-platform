package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="lead")
public class Lead extends BaseEntity {
 public String fullName;
 public String restaurantName;
 public String email;
 public String phone;
 public String location;
 public int branches;
 public String interestedPlan;
 public String message;
 public String status;
 public String notes;
 public java.util.UUID convertedTenantId;
}
