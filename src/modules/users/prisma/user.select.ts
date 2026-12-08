import { Prisma } from '@prisma/client';

export const userSelect = {
  id: true,
  businessId: true,
  imageUrl: true,
  imagePublicId: true,
  name: true,
  email: true,
  employeeNumber: true,
  telephone: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;
