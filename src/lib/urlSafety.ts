/**
 * Allows only safe relative paths (starting with single `/`) or `https://` URLs.
 * Blocks `javascript:`, `data:`, `vbscript:`, protocol-relative `//`, and non-HTTPS schemes.
 */
export function sanitizeSafeImageUrl(raw: string | undefined | null): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val.startsWith('/') && !val.startsWith('//')) {
    return val;
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return '';
}
