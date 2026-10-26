export function activationPasswordError(password: string, confirmation: string): string | null {
  if (password !== confirmation) return "Passwords do not match.";
  const bytes = new TextEncoder().encode(password).length;
  if (bytes < 12 || bytes > 72) return "Password must contain 12–72 UTF-8 bytes. Non-English characters may use more than one byte.";
  return null;
}
