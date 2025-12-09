import { Router } from 'express';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
// We need clerkClient to get the user's details
const { requireAuth, clerkClient } = require('@clerk/express');
import prisma from '../db.js';
// import { triggerMpesaStkPush } from '../lib/mpesa.js'; // Import the M-Pesa utility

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

// POST /api/portal/my-shipments - Creates a new shipment for the logged-in customer
router.post('/my-shipments', requireAuth(), async (req, res) => {
  try {
    const clerkId = req.auth.userId;

    // 1. Find the customer in our database
    // This will work because the GET request above ensures they exist, 
    // or if this is the very first action, we handle the missing customer error.
    const customer = await prisma.customer.findUnique({
      where: { clerkId },
    });

    if (!customer) {
      return res.status(404).json({ error: 'Customer profile not found. Please refresh the page to initialize your profile.' });
    }

    // 2. Get ALL shipment data from the request (Including new fields & M-Pesa number)
    const { 
      // Basic Info
      sender, senderEmail, receiverName, receiverPhone, destination, 
      // New Pickup Details
      senderName, senderPhone, pickupAddress,
      // Package Details
      packageType, weight, specialInstructions, 
      // Payment
      paymentMethod, mpesaNumber 
    } = req.body;

    if (!receiverName || !destination) {
      return res.status(400).json({ error: 'Receiver Name and Destination are required.' });
    }

    // 3. Create the new shipment with ALL details
    const tempShipment = await prisma.shipment.create({
      data: {
        trackingNumber: `temp-${Date.now()}`,
        status: 'Pending', // All new shipments start as Pending
        customerId: customer.id, // <-- Automatically link to the customer
        
        // --- Sender Mapping ---
        // Use provided sender info, or fallback to the Customer Profile info
        sender: sender || customer.shopName,
        senderEmail: senderEmail || customer.email,
        senderName: senderName || customer.shopName, // New Field
        senderPhone: senderPhone,                    // New Field
        pickupAddress: pickupAddress,                // New Field

        // --- Receiver Mapping ---
        receiverName: receiverName,
        receiverPhone: receiverPhone || null,
        destination: destination,

        // --- Package & Payment ---
        packageType: packageType,                    // New Field
        weight: weight,                              // New Field
        specialInstructions: specialInstructions,    // New Field
        paymentMethod: paymentMethod || 'Prepaid',   // New Field
      },
    });

    // 4. Generate the final tracking number
    const trackingNumber = `FP${tempShipment.id.slice(-6).toUpperCase()}`;
    const newShipment = await prisma.shipment.update({
      where: { id: tempShipment.id },
      data: { trackingNumber },
    });

    // 5. TRIGGER M-PESA IF PREPAID
    // Defaulting amount to 10 KES for now as dynamic pricing isn't implemented
    if (paymentMethod === 'Prepaid' && mpesaNumber) {
      console.log(`Initiating M-Pesa for ${trackingNumber} to ${mpesaNumber}`);
      
      // We trigger this asynchronously so the user gets the shipment ID immediately
      triggerMpesaStkPush(mpesaNumber, 10, trackingNumber)
        .then(response => {
          console.log("STK Push Response:", response);
        })
        .catch(err => console.error("STK Push Fail:", err));
    }

    res.status(201).json(newShipment);

  } catch (error) {
    console.error("Failed to create customer shipment:", error);
    res.status(500).json({ error: 'Failed to create shipment.' });
  }
});

export default router;