import { AuthProvider, PrismaClient } from '@prisma/client';

export async function seedBusiness(prisma: PrismaClient) {
  const prospect = await prisma.prospect.upsert({
    where: { email: 'business.prospect@test.com' },
    update: {},
    create: {
      name: 'Business Prospect',
      email: 'business.prospect@test.com',
      authProvider: AuthProvider.GOOGLE,
    },
  });

  const existing = await prisma.business.findFirst({
    where: { prospectId: prospect.id, name: 'Sample Business' },
  });

  return (
    existing ??
    prisma.business.create({
      data: {
        name: 'Sample Business',
        address: 'Mexico City',
        employeeCount: 5,
        prospectId: prospect.id,
      },
    })
  );
}
