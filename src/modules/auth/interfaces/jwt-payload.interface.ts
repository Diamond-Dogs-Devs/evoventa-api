import { Role } from '@prisma/client';

export interface JWTPayload {
  id: string;
  businessId: string;
  email: string;
  name: string;
  role?: Role;
}
