export function normalizeUrl(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    // Ignore non-http(s) pseudo-protocols immediately
    if (
      trimmed.startsWith('javascript:') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('tel:')
    ) {
      return null;
    }

    // This will inherently handle lowercasing the hostname
    const urlObj = new URL(trimmed);

    // Only allow HTTP/HTTPS
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
      return null;
    }

    // Remove fragments (e.g. #section1)
    urlObj.hash = '';

    let normalized = urlObj.toString();

    // Standardize trailing slash removal for consistent caching/dedupe
    if (normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1);
    }

    return normalized;
  } catch (e) {
    // If new URL() throws, it's an invalid URL structure
    return null;
  }
}
