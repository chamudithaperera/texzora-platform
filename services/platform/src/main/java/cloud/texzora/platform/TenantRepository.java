package cloud.texzora.platform;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TenantRepository extends JpaRepository<Tenant, java.util.UUID> {}
