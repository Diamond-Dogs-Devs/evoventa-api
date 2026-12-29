import { expect, test } from 'bun:test';
import * as common from 'src/common';

test('[OK] the barrel exports ApiException and the exception filter', () => {
  expect(typeof common.ApiException).toBe('function');
  expect(typeof common.HttpCustomExceptionFilter).toBe('function');
});
