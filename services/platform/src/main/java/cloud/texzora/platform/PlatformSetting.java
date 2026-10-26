package cloud.texzora.platform;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
@Entity @Table(name="platform_setting")
public class PlatformSetting extends BaseEntity {
 public String settingKey;
 public String settingValue;
}
