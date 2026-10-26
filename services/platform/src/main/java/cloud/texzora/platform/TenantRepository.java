package cloud.texzora.platform;

import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface TenantRepository extends JpaRepository<Tenant, UUID> {
  boolean existsBySlug(String slug);

  Optional<Tenant> findByIdempotencyKey(String key);

  @Query(
      "select t from Tenant t where (:status = '' or t.status = :status) and (lower(t.restaurantName) like lower(concat('%',:search,'%')) or lower(t.email) like lower(concat('%',:search,'%')) or lower(t.slug) like lower(concat('%',:search,'%')) or lower(t.ownerName) like lower(concat('%',:search,'%')))")
  Page<Tenant> search(
      @Param("search") String search, @Param("status") String status, Pageable pageable);
}
