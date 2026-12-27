import { conflict, forbidden } from '../lib/errors.js';

/** The user's primary email, only if Clerk has verified it. */
export function verifiedEmail(user) {
  const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
  return primary?.verification?.status === 'verified' ? primary.emailAddress.toLowerCase() : null;
}

export function createDriverService({ prisma, getUser }) {
  /** Links a signed-in driver to their record, creating it on first use. */
  async function ensure(userId) {
    const existing = await prisma.driver.findUnique({ where: { clerkId: userId } });
    if (existing) return existing;

    const user = await getUser(userId);
    const email = verifiedEmail(user);
    if (!email) throw conflict('EMAIL_NOT_VERIFIED', 'Verify your email address before using the driver app.');

    // Dispatch may have added this driver by email before they signed up. Only
    // placeholder records can be claimed, never one linked to another account.
    const byEmail = await prisma.driver.findUnique({ where: { email } });
    if (byEmail) {
      if (!byEmail.clerkId.startsWith('manual_')) throw conflict('DRIVER_LINKED', 'This email is linked to another driver account. Contact dispatch.');
      return prisma.driver.update({ where: { id: byEmail.id }, data: { clerkId: userId } });
    }
    return prisma.driver.upsert({
      where: { clerkId: userId },
      update: {},
      create: {
        clerkId: userId,
        email,
        name: [user.firstName, user.lastName].filter(Boolean).join(' ') || 'New Driver',
        phone: user.phoneNumbers[0]?.phoneNumber ?? 'N/A',
      },
    });
  }

  async function current(actor) {
    if (actor.role !== 'driver') throw forbidden('Only drivers can do this.');
    const driver = await ensure(actor.userId);
    if (driver.status === 'Inactive') throw forbidden('Your driver account is inactive. Contact dispatch.');
    return driver;
  }

  return { ensure, current };
}
