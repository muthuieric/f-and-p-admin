import { Router } from 'express';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { requireAuth, clerkClient } = require('@clerk/express');
import prisma from '../db.js';
import { triggerStkPush } from '../services/mpesaService.js';

const router = Router();

// GET /api/portal/my-shipments
router.get('/my-shipments', requireAuth(), async (req, res) => {
  try {
    const { userId: clerkId } = req.auth();

    const user = await clerkClient.users.getUser(clerkId);
    const email = user.emailAddresses.find(e => e.id === user.primaryEmailAddressId)?.emailAddress;

    if (!email) return res.status(400).json({ error: 'User email not found.' });

    const customer = await prisma.customer.upsert({
      where: { clerkId },
      update: { email: email.toLowerCase() },
      create: {
        clerkId,
        email: email.toLowerCase(),
        shopName: user.firstName || "New Customer",
      },
    });

    const shipments = await prisma.shipment.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: 'desc' },
    });

    res.json(shipments);
  } catch (error) {
    console.error("Fetch Error:", error);
    res.status(500).json({ error: 'Failed to fetch shipments.' });
  }
});

// POST /api/portal/my-shipments
router.post('/my-shipments', requireAuth(), async (req, res) => {
  try {
    const { userId: clerkId } = req.auth();

    const customer = await prisma.customer.findUnique({ where: { clerkId } });
    if (!customer) return res.status(404).json({ error: 'Customer profile not found. Refresh page.' });

    const { 
      sender, senderEmail, receiverName, receiverPhone, destination, 
      senderName, senderPhone, pickupAddress,
      packageType, weight, specialInstructions, 
      paymentMethod, mpesaNumber 
    } = req.body;

    // Create Shipment
    const tempShipment = await prisma.shipment.create({
      data: {
        trackingNumber: `temp-${Date.now()}`,
        status: 'Pending',
        paymentStatus: 'Pending',
        customerId: customer.id,
        sender: sender || customer.shopName,
        senderEmail: senderEmail || customer.email,
        senderName: senderName || customer.shopName,
        senderPhone, pickupAddress,
        receiverName, receiverPhone, destination,
        packageType, weight, specialInstructions,
        paymentMethod: paymentMethod || 'Prepaid',
      },
    });

    const trackingNumber = `FP${tempShipment.id.slice(-6).toUpperCase()}`;
    let mpesaData = null;

    if (paymentMethod === 'Prepaid' && mpesaNumber) {
      console.log(`Initiating M-Pesa for ${trackingNumber} to ${mpesaNumber}`);
      try {
        const stkResponse = await triggerStkPush(mpesaNumber, 1); 
        mpesaData = stkResponse;

        await prisma.shipment.update({
          where: { id: tempShipment.id },
          data: { trackingNumber, checkoutRequestId: stkResponse.CheckoutRequestID },
        });
      } catch (err) {
        console.error("STK Push Failed:", err);
        
        // ⚠️ CRITICAL FIX: REMOVED "await prisma.shipment.delete(...)"
        // Instead, just mark status as Failed so the record persists
        await prisma.shipment.update({
          where: { id: tempShipment.id },
          data: { 
            trackingNumber, 
            paymentStatus: 'Failed', 
            failureReason: 'Initiation Failed (Network/Number)' 
          },
        });

        // Return 201 (Created) instead of 400 so the frontend doesn't crash
        return res.status(201).json({ 
          success: true, 
          trackingNumber,
          shipmentId: tempShipment.id, 
          paymentError: "M-Pesa failed to start. Please try again." 
        });
      }
    } else {
      await prisma.shipment.update({
        where: { id: tempShipment.id },
        data: { trackingNumber },
      });
    }

    res.status(201).json({ 
      success: true, 
      trackingNumber, 
      shipmentId: tempShipment.id,
      mpesaResponse: mpesaData 
    });

  } catch (error) {
    console.error("Create Shipment Error:", error);
    res.status(500).json({ error: 'Failed to create shipment.' });
  }
});

// Check Status Route
router.get('/status/:id', requireAuth(), async (req, res) => {
  try {
    const shipment = await prisma.shipment.findUnique({
      where: { id: req.params.id },
      select: { paymentStatus: true, mpesaReceipt: true, failureReason: true }
    });
    if (!shipment) return res.status(404).json({ error: "Shipment not found" });
    res.json(shipment);
  } catch (error) {
    res.status(500).json({ error: "Check failed" });
  }
});

export default router;