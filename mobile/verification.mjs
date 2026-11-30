const tokenPattern = /^[0-9a-f]{64}$/i;

export function getVerificationToken(value) {
  const input = value.trim();
  if (tokenPattern.test(input)) return input.toLowerCase();

  try {
    const link = new URL(input);
    if (!['http:', 'https:'].includes(link.protocol) || !link.pathname.endsWith('/verify-email')) return null;
    const tokens = link.searchParams.getAll('token');
    if (tokens.length === 1 && tokenPattern.test(tokens[0])) return tokens[0].toLowerCase();
  } catch {
    return null;
  }

  return null;
}
