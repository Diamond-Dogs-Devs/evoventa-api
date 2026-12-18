/// <reference types="jest" />
import { selectTests } from '../../scripts/test-branch';

describe('selección de pruebas de la rama', () => {
  test('[OK] ejecuta solo las pruebas de archivos fuente modificados', () => {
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

  test('[ERROR] informa todos los archivos fuente sin pruebas', () => {
    const files = ['src/main.ts', 'src/config/envs.ts'];
    expect(selectTests(files, (path) => files.includes(path))).toEqual({
      tests: [],
      missing: [
        'src/config/envs.ts → test/config/envs.test.ts o test/config/envs.spec.ts',
        'src/main.ts → test/main.test.ts o test/main.spec.ts',
      ],
    });
  });

  test('[OK] ignora cambios fuera de src, pruebas y archivos eliminados', () => {
    const changed = [
      'test/modules/auth/auth.service.test.ts',
      'test/users/users.service.test.ts',
      'scripts/test-branch.ts',
      'README.md',
      'src/removed.ts',
      'src/example.spec.ts',
      'src/example.test.ts',
      'src/data.json',
    ];
    const existing = new Set([
      'src/modules/auth/auth.service.ts',
      ...changed.filter(
        (path) => !path.includes('auth') && path !== 'src/removed.ts',
      ),
    ]);
    expect(selectTests(changed, (path) => existing.has(path))).toEqual({
      tests: [],
      missing: [],
    });
  });

  test('[OK] reconoce las pruebas de módulos en test/<dominio> sin duplicarlas', () => {
    const source = 'src/modules/register/prospect.service.ts';
    const tests = [
      'test/register/prospect.service.spec.ts',
      'test/register/prospect.service.test.ts',
    ];
    const existing = new Set([source, ...tests]);
    expect(
      selectTests([source, source, ...tests], (path) => existing.has(path)),
    ).toEqual({
      tests,
      missing: [],
    });
  });
});
