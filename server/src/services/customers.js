import { conflict } from '../lib/errors.js';
import { verifiedEmail } from './drivers.js';

export function createCustomerService({ prisma, getUser }) {
  return {
    async ensure(userId) {
      const existing = await prisma.customer.findUnique({ where: { clerkId: userId } });
      if (existing) return existing;

      const user = await getUser(userId);
      const email = verifiedEmail(user);
      if (!email) throw conflict('EMAIL_NOT_VERIFIED', 'Verify your email address to use the portal.');
      if (await prisma.customer.findUnique({ where: { email } })) {
        throw conflict('EMAIL_IN_USE', 'This email already belongs to another customer account. Contact support.');
      }
      return prisma.customer.upsert({
        where: { clerkId: userId },
        update: {},
        create: { clerkId: userId, email, shopName: user.firstName || 'New Customer' },
      });
    },
  };
}
