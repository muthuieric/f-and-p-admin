// For when the only admin has lost both the phone and the recovery codes.
// Run on the server: npm run reset-two-step -- user_123
import 'dotenv/config';
import prisma from '../src/db.js';
import { audit } from '../src/services/audit.js';

const id = process.argv[2];
if (!/^user_\w+$/.test(id ?? '')) {
  console.error('Give the user id from the Clerk dashboard, for example: npm run reset-two-step -- user_123');
  process.exit(1);
}
const [{ count }] = await prisma.$transaction([
  prisma.twoStep.deleteMany({ where: { userId: id } }),
  audit(prisma, { correlationId: 'command-line' }, 'two_step.reset', 'user', id),
]);
console.log(count ? 'Done. They will set up two-step sign-in again at the next visit.' : 'That user has no two-step sign-in set up.');
await prisma.$disconnect();
