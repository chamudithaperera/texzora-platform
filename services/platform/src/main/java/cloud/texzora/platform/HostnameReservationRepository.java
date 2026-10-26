package cloud.texzora.platform;

import org.springframework.data.jpa.repository.JpaRepository;

public interface HostnameReservationRepository
    extends JpaRepository<HostnameReservation, java.util.UUID> {}
