package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="plan")
public class Plan extends BaseEntity {
 public String name;
 public java.math.BigDecimal monthlyPrice;
 public java.math.BigDecimal annualPrice;
 public String features;
 public int branchLimit;
 public int userLimit;
 public int terminalLimit;
 public String status;
 public int displayOrder;
 public boolean publicVisible;
 public boolean pricePublished;
}
