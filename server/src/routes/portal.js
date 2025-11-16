import { Router } from 'express';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
// We need clerkClient to get the user's details
const { requireAuth, clerkClient } = require('@clerk/express');
import prisma from '../db.js';

const router = Router();

// GET /api/portal/my-shipments
// Fetches only the shipments for the currently logged-in customer
router.get('/my-shipments', requireAuth(), async (req, res) => {
  try {
    const clerkId = req.auth.userId;

    // 1. Get the full user object from Clerk
    const user = await clerkClient.users.getUser(clerkId);
    const email = user.emailAddresses.find(e => e.id === user.primaryEmailAddressId)?.emailAddress;

    if (!email) {
      return res.status(400).json({ error: 'User email not found.' });
    }

    // 2. Find OR Create a Customer profile in our database
    const customer = await prisma.customer.upsert({
      where: { clerkId },
      // If found, update their email just in case
      update: { email: email.toLowerCase() },
      // If not found, create a new customer record
      create: {
        clerkId: clerkId,
        email: email.toLowerCase(),
        shopName: user.firstName || "New Customer", // Use their first name as a default
      },
    });
    // --- END OF FIX ---

    // 3. Fetch all shipments that belong to this customer
    const shipments = await prisma.shipment.findMany({
      where: {
        customerId: customer.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    res.json(shipments);

  } catch (error) {
    console.error("Failed to fetch customer shipments:", error);
    res.status(500).json({ error: 'Failed to fetch shipments.' });
  }
});

// --- THIS IS THE NEW ENDPOINT ---
// POST /api/portal/my-shipments - Creates a new shipment for the logged-in customer
router.post('/my-shipments', requireAuth(), async (req, res) => {
  try {
    const clerkId = req.auth.userId;

    // 1. Find the customer in our database
    // This will now work, because the GET request above will have created them.
    const customer = await prisma.customer.findUnique({
      where: { clerkId },
    });

    if (!customer) {
      return res.status(404).json({ error: 'Customer profile not found.' });
    }

    // 2. Get the shipment data from the request
    const { sender, senderEmail, receiverName, receiverPhone, destination } = req.body;

    if (!sender || !receiverName || !destination) {
      return res.status(400).json({ error: 'Sender, Receiver Name, and Destination are required.' });
    }

    // 3. Create the new shipment
    const tempShipment = await prisma.shipment.create({
      data: {
        trackingNumber: `temp-${Date.now()}`,
        sender: sender,
        senderEmail: senderEmail || null,
        receiverName: receiverName,
        receiverPhone: receiverPhone || null,
        destination: destination,
        status: 'Pending', // All new shipments start as Pending
        customerId: customer.id, // <-- Automatically link to the customer
      },
    });

    // 4. Generate the final tracking number
    const trackingNumber = `FP${tempShipment.id.slice(-6).toUpperCase()}`;
    const newShipment = await prisma.shipment.update({
      where: { id: tempShipment.id },
      data: { trackingNumber },
    });

    res.status(201).json(newShipment);

  } catch (error) {
    console.error("Failed to create customer shipment:", error);
    res.status(500).json({ error: 'Failed to create shipment.' });
  }
});


export default router;