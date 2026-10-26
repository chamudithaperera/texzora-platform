package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.web.util.matcher.IpAddressMatcher;
import org.springframework.stereotype.Component;

/** Only a configured, isolated ingress may supply the canonical client-IP header. */
@Component
public class RequestClient {
  private final List<IpAddressMatcher> trusted;

  public RequestClient(@Value("${texzora.trusted-proxy-cidrs:}") String cidrs) {
    trusted =
        Arrays.stream(cidrs.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .map(IpAddressMatcher::new)
            .toList();
  }

  public String address(HttpServletRequest req) {
    String ip = req.getHeader("X-Texzora-Client-IP");
    if (ip != null
        && ip.matches("[0-9a-fA-F:.]{3,45}")
        && trusted.stream().anyMatch(m -> m.matches(req.getRemoteAddr()))) {
      try {
        return java.net.InetAddress.getByName(ip).getHostAddress();
      } catch (Exception ignored) {
      }
    }
    return req.getRemoteAddr();
  }
}
