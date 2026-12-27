// Adds the standard Nairobi delivery zones. Safe to run more than once.
import 'dotenv/config';
import prisma from '../src/db.js';

const zones = [
  ['Jogoo Road', 'All through to Ruai'],
  ['Mombasa Road', 'All through to Kitengela'],
  ['CBD & Eastlands', 'CBD, Eastleigh, Dandora, and part of Jamhuri'],
  ['Ngong Road', 'Kilimani, Karen all through to Kiserian'],
  ['Westlands', 'Westlands Road all through to Kikuyu'],
];

for (const [name, description] of zones) {
  if (!(await prisma.route.findFirst({ where: { name } }))) await prisma.route.create({ data: { name, description } });
}
console.log(`Delivery zones ready: ${await prisma.route.count()}`);
await prisma.$disconnect();
