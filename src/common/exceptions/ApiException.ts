import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * HTTP error with a user-facing Spanish message and a stable machine code, so
 * clients can show `message` as it comes instead of translating it.
 * The response body is `{ statusCode, code, message }`.
 */
export class ApiException extends HttpException {
  constructor(
    status: HttpStatus,
    public readonly code: string,
    message: string,
  ) {
    super({ statusCode: status, code, message }, status);
  }
}
