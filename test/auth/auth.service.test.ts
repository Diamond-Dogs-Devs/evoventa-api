import { describe, expect, mock, test } from 'bun:test';
import { ConsoleLogger, HttpException, Logger } from '@nestjs/common';
import { Role } from '@prisma/client';
import { hashSync } from 'bcrypt';
import { appLogger, LogRecord } from 'src/common/logger';
import { AuthService } from 'src/modules/auth/auth.service';

const identity = { id: 'user-1', email: 'user@example.com', name: 'Ada' };

function setup(payload: object, businessId: string | null = 'business-1') {
  const findUnique = mock(async () => ({
    email: identity.email,
    businessId,
    role: Role.USER,
  }));
  const service = Object.assign(Object.create(AuthService.prototype), {
    jwtService: { verify: () => payload },
    user: { findUnique },
  }) as AuthService;
  return { service, findUnique };
}

describe('AuthService.verifyToken', () => {
  test('[OK] resolves the active user business for a token issued before scoping', async () => {
    const { service, findUnique } = setup(identity);
    await expect(service.verifyToken('user-jwt')).resolves.toEqual({
      ...identity,
      businessId: 'business-1',
      role: Role.USER,
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: identity.id, isActive: true },
      select: { businessId: true, email: true, role: true },
    });
  });

  test('[OK] uses the current business and role from the user record', async () => {
    const { service } = setup({
      ...identity,
      businessId: 'old-business',
      role: Role.ADMIN,
    });
    await expect(service.verifyToken('user-jwt')).resolves.toMatchObject({
      businessId: 'business-1',
      role: Role.USER,
    });
  });

  test('[ERROR] rejects users without a business assignment', async () => {
    const { service } = setup(identity, null);
    await expect(service.verifyToken('user-jwt')).rejects.toBeInstanceOf(
      HttpException,
    );
  });

  test('[ERROR] rejects a prospect token in regular user routes', async () => {
    const { service, findUnique } = setup({
      sub: 'prospect-1',
      type: 'prospect',
    });
    await expect(service.verifyToken('prospect-jwt')).rejects.toBeInstanceOf(
      HttpException,
    );
    expect(findUnique).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects a business registration token in regular user routes', async () => {
    const { service, findUnique } = setup({
      sub: identity.id,
      type: 'business_registration',
    });
    await expect(
      service.verifyToken('business-registration-jwt'),
    ).rejects.toBeInstanceOf(HttpException);
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe('AuthService.verifyBusinessRegistrationToken', () => {
  test('[OK] returns an active user without a business for a registration token', async () => {
    const user = { ...identity, telephone: '5512345678' };
    const findUnique = mock(async () => user);
    const service = Object.assign(Object.create(AuthService.prototype), {
      jwtService: {
        verify: () => ({ sub: identity.id, type: 'business_registration' }),
      },
      user: { findUnique },
    }) as AuthService;

    await expect(
      service.verifyBusinessRegistrationToken('registration-jwt'),
    ).resolves.toEqual(user);
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: identity.id, isActive: true, businessId: null },
      select: { id: true, name: true, email: true, telephone: true },
    });
  });

  test('[ERROR] rejects a token with claims for another purpose', async () => {
    const findUnique = mock(async () => identity);
    const service = Object.assign(Object.create(AuthService.prototype), {
      jwtService: { verify: () => ({ sub: identity.id, type: 'user' }) },
      user: { findUnique },
    }) as AuthService;

    await expect(
      service.verifyBusinessRegistrationToken('user-jwt'),
    ).rejects.toThrow('Invalid business registration token');
    expect(findUnique).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects a registration token for an inactive or linked user', async () => {
    const service = Object.assign(Object.create(AuthService.prototype), {
      jwtService: {
        verify: () => ({ sub: identity.id, type: 'business_registration' }),
      },
      user: { findUnique: async () => null },
    }) as AuthService;

    await expect(
      service.verifyBusinessRegistrationToken('registration-jwt'),
    ).rejects.toThrow('Invalid business registration token');
  });
});

test('[OK] registers in the admin business and signs the new user token', async () => {
  const businessId = 'business-1';
  const dto = {
    name: identity.name,
    email: identity.email,
    employeeNumber: 'EMP-1',
    telephone: '5512345678',
    password: 'Strong123!',
    role: Role.USER,
  };
  const create = mock(
    async ({ data }: { data: typeof dto & { businessId: string } }) => ({
      ...data,
      id: identity.id,
    }),
  );
  const sign = mock(() => 'user-jwt');
  const service = Object.assign(Object.create(AuthService.prototype), {
    jwtService: { sign },
    user: { findUnique: async () => null, create },
  }) as AuthService;

  const response = await service.registerUser(dto, businessId);
  expect(response.user).toMatchObject({
    businessId,
    email: identity.email,
    id: identity.id,
  });
  expect(response.user).not.toHaveProperty('password');
  expect(create).toHaveBeenCalledWith({
    data: { ...dto, businessId, password: expect.any(String) },
  });
  expect(sign).toHaveBeenCalledWith(
    expect.objectContaining({ businessId, id: identity.id }),
  );
});

test('[OK] login signs a token with the active user business', async () => {
  const password = 'Strong123!';
  const businessId = 'business-1';
  const user = {
    ...identity,
    isActive: true,
    businessId,
    password: hashSync(password, 4),
  };
  const sign = mock(() => 'user-jwt');
  const logger = { log: mock(() => {}), error: mock(() => {}) };
  const service = Object.assign(Object.create(AuthService.prototype), {
    jwtService: { sign },
    user: { findUnique: async () => user },
    logger,
  }) as AuthService;

  await expect(
    service.loginUser({ email: user.email, password }),
  ).resolves.toMatchObject({
    token: 'user-jwt',
    user: { businessId },
  });
  expect(sign).toHaveBeenCalledWith(
    expect.objectContaining({ businessId, id: user.id }),
  );
  expect(logger.log).toHaveBeenCalledWith('Iniciando login');
  expect(logger.error).not.toHaveBeenCalled();
  await expect(
    service.loginUser({ email: user.email, password: 'incorrect' }),
  ).rejects.toThrow('Invalid credentials');
  expect(logger.error).toHaveBeenCalledWith(
    `Error durante el login - ${user.email}`,
    expect.stringContaining('Invalid credentials'),
  );
});

describe('AuthService.loginUser without a business', () => {
  const password = 'Strong123!';
  const user = {
    ...identity,
    isActive: true,
    businessId: null,
    password: hashSync(password, 4),
  };

  function setupLegacyLogin(isActive = true) {
    const sign = mock(() => 'business-registration-jwt');
    const logger = { log: mock(() => {}), error: mock(() => {}) };
    const service = Object.assign(Object.create(AuthService.prototype), {
      jwtService: { sign },
      user: { findUnique: async () => ({ ...user, isActive }) },
      logger,
    }) as AuthService;
    return { service, sign, logger };
  }

  test('[OK] signals business registration after validating credentials', async () => {
    const { service, sign } = setupLegacyLogin();
    await expect(
      service.loginUser({ email: user.email, password }),
    ).resolves.toEqual({
      requiresBusinessRegistration: true,
      token: 'business-registration-jwt',
    });
    expect(sign).toHaveBeenCalledWith(
      { sub: user.id, type: 'business_registration' },
      { expiresIn: '15m' },
    );
  });

  test('[ERROR] rejects a wrong password without signaling registration', async () => {
    const { service, sign } = setupLegacyLogin();
    await expect(
      service.loginUser({ email: user.email, password: 'incorrect' }),
    ).rejects.toThrow('Invalid credentials');
    expect(sign).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects an inactive account even with the correct password', async () => {
    const { service, sign } = setupLegacyLogin(false);
    await expect(
      service.loginUser({ email: user.email, password }),
    ).rejects.toThrow('Invalid credentials');
    expect(sign).not.toHaveBeenCalled();
  });

  test('[ERROR] logs and rethrows a database failure', async () => {
    const failure = new Error('Database unavailable');
    const logger = { log: mock(() => {}), error: mock(() => {}) };
    const service = Object.assign(Object.create(AuthService.prototype), {
      user: { findUnique: async () => Promise.reject(failure) },
      logger,
    }) as AuthService;

    await expect(
      service.loginUser({ email: user.email, password }),
    ).rejects.toBe(failure);
    expect(logger.log).toHaveBeenCalledWith('Iniciando login');
    expect(logger.error).toHaveBeenCalledWith(
      `Error durante el login - ${user.email}`,
      expect.stringContaining('Database unavailable'),
    );
  });

  test('[ERROR] logs and rethrows an unknown failure', async () => {
    const failure = { code: 'UNEXPECTED' };
    const logger = { log: mock(() => {}), error: mock(() => {}) };
    const service = Object.assign(Object.create(AuthService.prototype), {
      user: { findUnique: async () => Promise.reject(failure) },
      logger,
    }) as AuthService;

    await expect(
      service.loginUser({ email: user.email, password }),
    ).rejects.toBe(failure);
    expect(logger.error).toHaveBeenCalledWith(
      `Error durante el login - ${user.email}`,
      'Unexpected login error',
    );
  });

  test('[OK] sends login events through the common logger wrapper', async () => {
    const records: LogRecord[] = [];
    const unsubscribe = appLogger.subscribe((record) => records.push(record));
    const service = Object.assign(Object.create(AuthService.prototype), {
      user: { findUnique: async () => null },
      logger: new Logger('Auth-Service'),
    }) as AuthService;
    Logger.overrideLogger(appLogger);

    try {
      await expect(
        service.loginUser({ email: user.email, password }),
      ).rejects.toThrow('Invalid credentials');
      expect(records).toEqual([
        expect.objectContaining({
          level: 'log',
          message: 'Iniciando login',
          context: 'Auth-Service',
        }),
        expect.objectContaining({
          level: 'error',
          message: `Error durante el login - ${user.email}`,
          context: 'Auth-Service',
        }),
      ]);
    } finally {
      unsubscribe();
      Logger.overrideLogger(new ConsoleLogger());
    }
  });
});
