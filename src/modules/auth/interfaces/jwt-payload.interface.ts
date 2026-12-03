import { Role } from '@prisma/client';

export interface JWTPayload {
  id: string;
  email: string;
  name: string;
  role?: Role;
}
