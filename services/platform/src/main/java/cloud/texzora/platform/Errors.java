package cloud.texzora.platform;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
public class Errors {
  public static class Problem extends RuntimeException {
    public final int status;

    public Problem(int status, String message) {
      super(message);
      this.status = status;
    }
  }

  @ExceptionHandler(Problem.class)
  ResponseEntity<?> problem(Problem e) {
    return ResponseEntity.status(e.status).body(java.util.Map.of("message", e.getMessage()));
  }

  @ExceptionHandler(RateLimiter.RateExceeded.class)
  ResponseEntity<?> rate() {
    return ResponseEntity.status(429)
        .body(java.util.Map.of("message", "Too many attempts. Please try again in 15 minutes."));
  }

  @ExceptionHandler({
    MethodArgumentNotValidException.class,
    jakarta.validation.ConstraintViolationException.class,
    org.springframework.http.converter.HttpMessageNotReadableException.class,
    org.springframework.web.bind.MissingRequestHeaderException.class,
    org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class
  })
  ResponseEntity<?> invalid(Exception e) {
    return ResponseEntity.badRequest()
        .body(java.util.Map.of("message", "Please check the required fields and their formats."));
  }

  @ExceptionHandler({
    DataIntegrityViolationException.class,
    org.springframework.orm.ObjectOptimisticLockingFailureException.class
  })
  ResponseEntity<?> conflict(Exception e) {
    return ResponseEntity.status(409)
        .body(
            java.util.Map.of(
                "message",
                "A value is already in use or this record was changed. Reload and try again."));
  }

  @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
  ResponseEntity<?> notFound() {
    return ResponseEntity.status(404).body(java.util.Map.of("message", "Endpoint not found."));
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<?> unknown(Exception e) {
    if (e instanceof org.springframework.security.access.AccessDeniedException)
      return ResponseEntity.status(403)
          .body(java.util.Map.of("message", "You do not have permission for this action."));
    return ResponseEntity.status(500)
        .body(java.util.Map.of("message", "The request could not be completed. Please try again."));
  }
}
