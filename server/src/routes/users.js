import { Router } from 'express';
// --- THIS IS THE NEW, CORRECT IMPORT ---
import { requireAuth, clerkClient } from '@clerk/express';
// ---------------------------------
import prisma from '../db.js';

const router = Router();

// A helper function to verify if the caller is an admin
const isAdmin = (req, res, next) => {
  // The ClerkExpressWithAuth middleware in index.js already
  // added 'req.auth' for us.
  if (req.auth.claims?.publicMetadata?.role !== 'admin') {
    return res.status(403).json({ error: 'Not Authorized' });
  }
  next();
};

// POST /api/users/set-role
// We chain the middleware: first, require a login, then check if they are an admin
router.post('/set-role', requireAuth(), isAdmin, async (req, res) => {
  const { id, role } = req.body;

  try {
    // 1. Update Clerk
    await clerkClient.users.updateUser(id, {
      publicMetadata: { role },
    });

    // 2. Update our local database
    const user = await clerkClient.users.getUser(id);
    const email = user.emailAddresses.find(e => e.id === user.primaryEmailAddressId)?.emailAddress;

    if (!email) throw new Error("User email not found.");

    if (role === "customer") {
      await prisma.customer.upsert({
        where: { clerkId: id },
        update: { email: email.toLowerCase() },
        create: {
          clerkId: id,
          email: email.toLowerCase(),
          shopName: user.firstName || "New Customer",
        },
      });
    }

    if (role === "driver") {
      await prisma.driver.upsert({
        where: { clerkId: id },
        update: { email: email.toLowerCase() },
        create: {
          clerkId: id,
          email: email.toLowerCase(),
          name: user.firstName || "New Driver",
          phone: user.phoneNumbers[0]?.phoneNumber || "N/A",
        },
      });
    }
    
    res.status(200).json({ success: true, role });
  } catch (err) {
    console.error("Failed to set role:", err);
    res.status(500).json({ error: 'Failed to set role' });
  }
});

// POST /api/users/remove-role
router.post('/remove-role', requireAuth(), isAdmin, async (req, res) => {
  const { id } = req.body;

  try {
    await clerkClient.users.updateUser(id, {
      publicMetadata: { role: null },
    });
    res.status(200).json({ success: true, role: null });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove role' });
  }
});

export default router;