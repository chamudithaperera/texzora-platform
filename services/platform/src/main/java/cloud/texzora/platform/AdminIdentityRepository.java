package cloud.texzora.platform;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdminIdentityRepository extends JpaRepository<AdminIdentity, UUID> {
  Optional<AdminIdentity> findByEmailIgnoreCase(String email);

  Optional<AdminIdentity> findByEmailIgnoreCaseOrUsernameIgnoreCase(String email, String username);
}
