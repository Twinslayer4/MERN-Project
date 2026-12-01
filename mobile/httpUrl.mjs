export function getHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const input = value.trim().replace(/^https?:/i, scheme => scheme.toLowerCase());
  const authority = input.match(/^https?:\/\/([^/?#]+)/)?.[1];
  // React Native's username parser can mistake an @ in the path or query for credentials.
  if (!authority || /[@\s]/.test(authority) || input.includes('\\')) return null;

  try {
    const url = new URL(input);
    return url.hostname ? url.href : null;
  } catch {
    return null;
  }
}
