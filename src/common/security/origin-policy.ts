export function isAllowedOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
  production: boolean,
): boolean {
  if (!origin) {
    return !production;
  }

  try {
    const url = new URL(origin);
    if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol)) {
      return false;
    }

    if (production) {
      const hostname = url.hostname.toLowerCase();
      if (
        hostname === 'localhost' ||
        hostname.endsWith('.localhost') ||
        hostname === '[::1]' ||
        hostname.startsWith('127.') ||
        hostname === '0.0.0.0'
      ) {
        return false;
      }
    }

    return allowedOrigins.includes(origin);
  } catch {
    return false;
  }
}

export function isServerSideOnboardingRequest(
  path: string,
  origin: string | undefined,
  production: boolean,
): boolean {
  return (
    production &&
    !origin &&
    (path === '/api/businesses' ||
      path.startsWith('/api/businesses/') ||
      path === '/api/users/onboarding' ||
      path === '/api/auth/verifyBusinessRegistration')
  );
}
