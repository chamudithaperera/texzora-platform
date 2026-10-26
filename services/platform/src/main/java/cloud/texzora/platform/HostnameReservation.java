package cloud.texzora.platform;

import jakarta.persistence.*;

@Entity
@Table(name = "hostname_reservation")
public class HostnameReservation extends BaseEntity {
  public java.util.UUID tenantId;
  public String hostname;
}
