import { expect, test } from 'bun:test';
import { HttpException, HttpStatus } from '@nestjs/common';
import { ApiException } from 'src/common/exceptions/ApiException';

test('[OK] is an HttpException with the given status', () => {
  const error = new ApiException(HttpStatus.BAD_REQUEST, 'SOME_CODE', 'Hola');
  expect(error).toBeInstanceOf(HttpException);
  expect(error.getStatus()).toBe(400);
});

test('[OK] the body carries statusCode, code and the Spanish message', () => {
  const error = new ApiException(
    HttpStatus.NOT_FOUND,
    'PRICE_LIST_NOT_FOUND',
    'La lista de precio ya no existe.',
  );
  expect(error.getResponse()).toEqual({
    statusCode: 404,
    code: 'PRICE_LIST_NOT_FOUND',
    message: 'La lista de precio ya no existe.',
  });
  expect(error.code).toBe('PRICE_LIST_NOT_FOUND');
});
