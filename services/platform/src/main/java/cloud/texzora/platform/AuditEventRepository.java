package cloud.texzora.platform;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditEventRepository extends JpaRepository<AuditEvent, java.util.UUID> {}
