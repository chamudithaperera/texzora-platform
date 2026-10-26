package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="hostname_reservation")
public class HostnameReservation extends BaseEntity {
 public java.util.UUID tenantId;
 public String hostname;
}
