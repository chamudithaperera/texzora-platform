package cloud.texzora.platform;

import jakarta.persistence.*;

@Entity
@Table(name = "branch")
public class Branch extends BaseEntity {
  public java.util.UUID tenantId;
  public String name;
  public String address;
}
