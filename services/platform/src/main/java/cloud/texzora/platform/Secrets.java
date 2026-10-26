package cloud.texzora.platform;

import java.nio.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class Secrets {
  private final byte[] key;
  private final SecureRandom random = new SecureRandom();

  public Secrets(@Value("${texzora.encryption-key}") String value) {
    key = Base64.getDecoder().decode(value);
    if (key.length != 32)
      throw new IllegalArgumentException("ENCRYPTION_KEY must be base64 of 32 random bytes");
  }

  public String encrypt(String raw) {
    try {
      byte[] iv = new byte[12];
      random.nextBytes(iv);
      Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
      c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
      byte[] out = c.doFinal(raw.getBytes(StandardCharsets.UTF_8));
      return Base64.getEncoder()
          .encodeToString(ByteBuffer.allocate(12 + out.length).put(iv).put(out).array());
    } catch (Exception e) {
      throw new IllegalStateException("Encryption unavailable");
    }
  }

  public String decrypt(String value) {
    try {
      byte[] raw = Base64.getDecoder().decode(value);
      Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
      c.init(
          Cipher.DECRYPT_MODE,
          new SecretKeySpec(key, "AES"),
          new GCMParameterSpec(128, Arrays.copyOf(raw, 12)));
      return new String(c.doFinal(Arrays.copyOfRange(raw, 12, raw.length)), StandardCharsets.UTF_8);
    } catch (Exception e) {
      throw new IllegalStateException("Decryption unavailable");
    }
  }

  public String token() {
    byte[] b = new byte[32];
    random.nextBytes(b);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
  }

  public String hash(String value) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  public static long totpStep(String secret, String code, long lastStep, long epoch) {
    if (code == null || !code.matches("[0-9]{6}")) return -1;
    for (long step = epoch / 30 - 1; step <= epoch / 30 + 1; step++) {
      if (step <= lastStep) continue;
      try {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        int buffer = 0, bits = 0;
        var bytes = new java.io.ByteArrayOutputStream();
        for (char ch : secret.toUpperCase(Locale.ROOT).replace("=", "").toCharArray()) {
          int v = alphabet.indexOf(ch);
          if (v < 0) return -1;
          buffer = (buffer << 5) | v;
          bits += 5;
          if (bits >= 8) {
            bits -= 8;
            bytes.write((buffer >> bits) & 255);
          }
        }
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(bytes.toByteArray(), "HmacSHA1"));
        byte[] h = mac.doFinal(ByteBuffer.allocate(8).putLong(step).array());
        int o = h[19] & 15;
        int n =
            ((h[o] & 127) << 24)
                | ((h[o + 1] & 255) << 16)
                | ((h[o + 2] & 255) << 8)
                | (h[o + 3] & 255);
        if (MessageDigest.isEqual(
            String.format("%06d", n % 1000000).getBytes(StandardCharsets.US_ASCII),
            code.getBytes(StandardCharsets.US_ASCII))) return step;
      } catch (Exception e) {
        return -1;
      }
    }
    return -1;
  }
}
