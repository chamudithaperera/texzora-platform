package cloud.texzora.platform;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@org.springframework.scheduling.annotation.EnableScheduling
@SpringBootApplication(
    exclude =
        org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration
            .class)
public class Application {
  public static void main(String[] args) {
    if (java.util.Arrays.asList(args).contains("--migrate-only")) {
      org.flywaydb.core.Flyway.configure()
          .dataSource(System.getenv("DATABASE_URL"),System.getenv("DATABASE_USER"),System.getenv("DATABASE_PASSWORD"))
          .load().migrate();
      return;
    }
    SpringApplication.run(Application.class, args);
  }
}
