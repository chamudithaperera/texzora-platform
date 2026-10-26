package cloud.texzora.platform;

import jakarta.persistence.*;

@MappedSuperclass
public abstract class BaseEntity {
  @Id public java.util.UUID id = java.util.UUID.randomUUID();
  public java.time.Instant createdAt = java.time.Instant.now();
  @Version public long version;
}
