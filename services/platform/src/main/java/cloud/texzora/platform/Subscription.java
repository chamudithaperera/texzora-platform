package cloud.texzora.platform;

import jakarta.persistence.*;

@Entity
@Table(name = "subscription")
public class Subscription extends BaseEntity {
  public java.util.UUID tenantId;
  public java.util.UUID planId;
  public String billingCycle;
  public java.time.LocalDate startDate;
  public java.time.LocalDate endDate;
  public int trialDays;
  public String featureAllowances;
  public String status;
  public java.math.BigDecimal agreedPrice;
}
