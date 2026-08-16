export function sanitizeLog(input: string, max = 240): string {
  return input
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/pezi_add=[^&\s]+/gi, "pezi_add=[redacted]")
    .replace(/pezi_restore_[A-Za-z0-9]+/g, "pezi_restore_[redacted]")
    .replace(/https?:\/\/[^\s]+/gi, "[url]")
    .slice(0, max);
}
