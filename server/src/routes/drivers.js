import { Router } from 'express';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { requireAuth, clerkClient } = require('@clerk/express');
import prisma from '../db.js';
// Import the M-Pesa service logic
import { triggerStkPush } from '../services/mpesaService.js'; 

const router = Router();

// Debug log to confirm this file loaded
console.log("✅ Drivers Route Loaded");

/**
 * Helper: Find or Create Driver Profile based on Clerk Login
 */
const findOrCreateDriver = async (clerkId) => {
    let driver = await prisma.driver.findUnique({
        where: { clerkId: clerkId },
    });

    if (driver) return driver;

    try {
        const clerkUser = await clerkClient.users.getUser(clerkId);
        const email = clerkUser.emailAddresses.find(e => e.id === clerkUser.primaryEmailAddressId)?.emailAddress;
        const name = clerkUser.firstName || "New Driver";
        const phone = clerkUser.phoneNumbers[0]?.phoneNumber || "N/A";

        if (!email) throw new Error("Clerk user has no email.");

        // Check if created by Admin via email previously
        driver = await prisma.driver.findUnique({ where: { email: email.toLowerCase() } });

        if (driver) {
            return await prisma.driver.update({
                where: { id: driver.id },
                data: { clerkId: clerkId },
            });
        }

        return await prisma.driver.create({
            data: {
                clerkId: clerkId,
                email: email.toLowerCase(),
                name: name,
                phone: phone,
            },
        });
    } catch (createError) {
        console.error(`[Driver Auth Error]`, createError);
        throw new Error("Failed to secure driver profile.");
    }
};

// --- ROUTE 1: GET DRIVER TASKS (For Mobile Home Screen) ---
router.get('/', requireAuth(), async (req, res) => {
  try {
    // ⚠️ FIX WAS APPLIED HERE:
    // Old: const clerkId = req.auth.userId;
    // New: Use req.auth() as a function
    const { userId: clerkId } = req.auth();

    const driver = await findOrCreateDriver(clerkId);

    if (!driver) return res.status(500).json({ error: 'Driver profile missing.' });

    const tasks = await prisma.shipment.findMany({
      where: { driverId: driver.id },
      orderBy: { createdAt: 'desc' },
      // Return all fields needed for the App
      select: {
        id: true,
        trackingNumber: true,
        status: true,
        paymentStatus: true,
        amountPaid: true,
        mpesaReceipt: true,
        senderName: true,
        senderPhone: true,
        receiverName: true,
        receiverPhone: true,
        destination: true,
        pickupAddress: true,
        paymentMethod: true,
        specialInstructions: true,
        createdAt: true,
        updatedAt: true
      }
    });
    
    res.set('X-Driver-ID', driver.id);
    res.json(tasks);

  } catch (error) {
    console.error("Fetch Tasks Error:", error);
    res.status(500).json({ error: 'Failed to process request.' }); 
  }
});

// --- ROUTE 2: INITIATE PAYMENT (For Mobile Payment Screen) ---
router.post('/initiate-payment', requireAuth(), async (req, res) => {
  try {
    const { shipmentId, phoneNumber, amount } = req.body;

    if (!shipmentId || !phoneNumber) {
      return res.status(400).json({ error: "Missing shipment ID or phone." });
    }

    const shipment = await prisma.shipment.findUnique({ where: { id: shipmentId } });
    if (!shipment) return res.status(404).json({ error: "Shipment not found." });

    if (shipment.paymentStatus === 'Paid') {
      return res.status(400).json({ error: "Already PAID." });
    }

    console.log(`🚚 Driver triggering M-Pesa for ${shipment.trackingNumber}`);

    // Trigger STK Push (1 KES for testing)
    const payAmount = amount || 1; 
    const stkResponse = await triggerStkPush(phoneNumber, payAmount);

    // Save the CheckoutRequestID so the Callback knows which shipment to update
    await prisma.shipment.update({
      where: { id: shipmentId },
      data: {
        checkoutRequestId: stkResponse.CheckoutRequestID,
        paymentStatus: 'Pending',
        mpesaPhoneNumber: phoneNumber 
      }
    });

    res.json({
      success: true,
      message: "Prompt sent",
      checkoutRequestId: stkResponse.CheckoutRequestID
    });

  } catch (error) {
    console.error("Driver Payment Error:", error);
    res.status(500).json({ error: error.message || "Failed to initiate." });
  }
});

// --- ROUTE 3: ADMIN LIST (For Web Dashboard) ---
router.get('/list-all', async (req, res) => {
    try {
        const drivers = await prisma.driver.findMany({
            orderBy: { createdAt: 'desc' },
            include: { Vehicle: true },
        });
        res.json(drivers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch drivers.' });
    }
});

// --- ROUTE 4: ADMIN CREATE DRIVER ---
router.post('/', async (req, res) => {
    try {
        const { name, phone, status, email } = req.body;
        const newDriver = await prisma.driver.create({
            data: { 
                clerkId: `manual_${Date.now()}`, 
                name, phone, status, 
                email: email.toLowerCase() 
            },
        });
        res.status(201).json(newDriver);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create driver' });
    }
});

// --- ROUTE 5: ADMIN UPDATE DRIVER ---
router.put('/:id', async (req, res) => {
    try {
        const updatedDriver = await prisma.driver.update({
            where: { id: req.params.id },
            data: req.body,
        });
        res.json(updatedDriver);
    } catch (error) {
        res.status(500).json({ error: 'Update failed' });
    }
});

// --- ROUTE 6: ADMIN DELETE DRIVER ---
router.delete('/:id', async (req, res) => {
    try {
        await prisma.driver.delete({ where: { id: req.params.id } });
        res.status(204).send(); 
    } catch (error) {
        res.status(500).json({ error: 'Delete failed' });
    }
});

export default router;