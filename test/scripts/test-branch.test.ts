/// <reference types="jest" />
import { selectTests } from '../../scripts/test-branch';

describe('selección de pruebas de la rama', () => {
  test('ejecuta solo las pruebas de archivos fuente modificados', () => {
    const existing = new Set([
      'src/modules/orders/orders.service.ts',
      'src/modules/users/users.service.ts',
      'test/modules/orders/orders.service.test.ts',
      'test/modules/users/users.service.spec.ts',
      'test/modules/finance/finance.service.test.ts',
    ]);

    expect(
      selectTests(
        [
          'src/modules/orders/orders.service.ts',
          'src/modules/users/users.service.ts',
        ],
        (path) => existing.has(path),
      ),
    ).toEqual({
      tests: [
        'test/modules/orders/orders.service.test.ts',
        'test/modules/users/users.service.spec.ts',
      ],
      missing: [],
    });
  });

  test('informa las pruebas faltantes e incluye las pruebas modificadas', () => {
    const existing = new Set([
      'src/modules/register/prospect.controller.ts',
      'test/modules/orders/orders.service.test.ts',
    ]);

    expect(
      selectTests(
        [
          'src/modules/register/prospect.controller.ts',
          'test/modules/orders/orders.service.test.ts',
          'README.md',
        ],
        (path) => existing.has(path),
      ),
    ).toEqual({
      tests: ['test/modules/orders/orders.service.test.ts'],
      missing: [
        'src/modules/register/prospect.controller.ts → test/modules/register/prospect.controller.test.ts o test/modules/register/prospect.controller.spec.ts',
      ],
    });
  });

  test('detecta una prueba eliminada aunque el archivo fuente no cambie', () => {
    const existing = new Set(['src/modules/auth/auth.service.ts']);

    expect(
      selectTests(['test/modules/auth/auth.service.test.ts'], (path) =>
        existing.has(path),
      ),
    ).toEqual({
      tests: [],
      missing: [
        'src/modules/auth/auth.service.ts → test/modules/auth/auth.service.test.ts o test/modules/auth/auth.service.spec.ts',
      ],
    });
  });
});
