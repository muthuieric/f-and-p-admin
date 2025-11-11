import { Router } from 'express';
// --- THIS IS THE FIX ---
// We import the CommonJS Clerk package using the method the error log suggested
import pkg from '@clerk/nextjs/server';
const { auth, clerkClient } = pkg;
// -----------------------
import prisma from '../db.js';

const router = Router();

// A helper function to verify if the caller is an admin
const isAdmin = async (req, res, next) => {
  try {
    // We get the auth token from the 'Authorization' header
    const { sessionClaims } = auth(req); 
    if (sessionClaims?.metadata?.role !== 'admin') {
      return res.status(403).json({ error: 'Not Authorized' });
    }
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
};

// POST /api/users/set-role
router.post('/set-role', isAdmin, async (req, res) => {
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
router.post('/remove-role', isAdmin, async (req, res) => {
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