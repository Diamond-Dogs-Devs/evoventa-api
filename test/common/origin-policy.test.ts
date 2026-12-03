import { describe, expect, test } from 'bun:test';
import {
  isAllowedOrigin,
  isServerSideOnboardingRequest,
} from 'src/common/security/origin-policy';

const allowed = ['https://evoventa.example', 'http://localhost:4000'];

describe('política de origen del gateway', () => {
  test('[OK] permite el frontend configurado en producción', () => {
    expect(isAllowedOrigin('https://evoventa.example', allowed, true)).toBe(
      true,
    );
  });

  test('[ERROR] bloquea peticiones sin Origin en producción, incluso con token', () => {
    expect(isAllowedOrigin(undefined, allowed, true)).toBe(false);
  });

  test('[ERROR] bloquea localhost aunque esté en CLIENT_URLS', () => {
    expect(isAllowedOrigin('http://localhost:4000', allowed, true)).toBe(false);
    expect(
      isAllowedOrigin('http://127.0.0.1:4000', ['http://127.0.0.1:4000'], true),
    ).toBe(false);
  });

  test('[ERROR] bloquea orígenes no configurados o mal formados', () => {
    expect(isAllowedOrigin('https://other.example', allowed, true)).toBe(false);
    expect(
      isAllowedOrigin('https://evoventa.example/path', allowed, true),
    ).toBe(false);
    expect(isAllowedOrigin('not-a-url', allowed, true)).toBe(false);
  });

  test('[OK] permite clientes sin Origin y localhost en desarrollo', () => {
    expect(isAllowedOrigin(undefined, allowed, false)).toBe(true);
    expect(isAllowedOrigin('http://localhost:4000', allowed, false)).toBe(true);
  });
});

describe('onboarding desde el servidor Next.js', () => {
  test('[OK] permite llegar al guard de business y users sin Origin', () => {
    expect(isServerSideOnboardingRequest('/api/businesses', undefined, true)).toBe(true);
    expect(isServerSideOnboardingRequest('/api/businesses/123', undefined, true)).toBe(true);
    expect(isServerSideOnboardingRequest('/api/users/onboarding', undefined, true)).toBe(true);
  });

  test('[ERROR] no exceptúa otros servicios ni orígenes explícitos', () => {
    expect(isServerSideOnboardingRequest('/api/users', undefined, true)).toBe(false);
    expect(isServerSideOnboardingRequest('/api/businesses', 'http://localhost:4000', true)).toBe(false);
    expect(isServerSideOnboardingRequest('/api/businesses', undefined, false)).toBe(false);
  });
});
