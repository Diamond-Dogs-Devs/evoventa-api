import { expect, test } from 'bun:test';
import { validateSync } from 'class-validator';
import { CompleteProspectDto } from '../../../src/modules/users/dto/complete-prospect.dto';

const data = {
  email: 'demo@example.com',
  employeeNumber: '101',
  password: 'ValidPass1!',
};

test('[OK] completa el prospecto sin volver a pedir nombre, teléfono o rol', () => {
  expect(validateSync(Object.assign(new CompleteProspectDto(), data))).toEqual(
    [],
  );
});

test('[ERROR] excluye el rol y mantiene la validación del correo', () => {
  const dto = Object.assign(new CompleteProspectDto(), data, {
    role: 'ADMIN',
    email: 'invalid',
  });
  const errors = validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  expect(errors.map((error) => error.property).sort()).toEqual([
    'email',
    'role',
  ]);
});
