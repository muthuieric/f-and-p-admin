import { Router } from 'express';
// --- CORRECT IMPORT FOR CLERK ---
import { requireAuth } from '@clerk/express';
import prisma from '../db.js';
import imagekit from '../imagekit.js';
import { sendDeliveryConfirmation } from '../email.js';

const router = Router();

// GET /api/shipments/list-all - Admin Route
router.get('/list-all', async (req, res) => {
    try {
        const shipments = await prisma.shipment.findMany({
            orderBy: { createdAt: 'desc' },
        });
        res.json(shipments);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch all shipments.' });
    }
});

// GET /api/shipments/:id - Single Shipment
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const shipment = await prisma.shipment.findUnique({
      where: { id },
      include: {
        driver: { select: { name: true, id: true } }
      }
    });
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    res.json(shipment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch shipment' });
  }
});

// POST /api/shipments - Create New
router.post('/', async (req, res) => {
  try {
    const { sender, senderEmail, receiverName, receiverPhone, destination, status, driverId } = req.body;
    
    // Create with temp tracking
    const tempShipment = await prisma.shipment.create({
      data: { 
        trackingNumber: `temp-${Date.now()}`,
        sender, senderEmail, receiverName, receiverPhone, destination, status,
        driverId: driverId || null
      },
    });

    // Update with real tracking number
    const trackingNumber = `FP${tempShipment.id.slice(-6).toUpperCase()}`;
    const newShipment = await prisma.shipment.update({
        where: { id: tempShipment.id },
        data: { trackingNumber },
    });
    res.status(201).json(newShipment);
  } catch (error) {
    console.error("CREATE ERROR:", error);
    res.status(500).json({ error: 'Failed to create shipment' });
  }
});

// PUT /api/shipments/:id - Admin Update (Unsecured)
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        
        const updatedShipment = await prisma.shipment.update({
            where: { id },
            data: data,
        });
        res.json(updatedShipment);
    } catch (error) {
        console.error("ADMIN UPDATE ERROR:", error); 
        res.status(500).json({ error: 'Failed to update shipment.' });
    }
});

// --- SECURE ROUTE FOR MOBILE APP ---
// PUT /api/shipments/:id/secure
router.put('/:id/secure', requireAuth(), async (req, res) => {
    try {
        const { id } = req.params;
        const { status, failureReason, ...otherData } = req.body;

        // DEBUG LOG: Check your terminal when you tap "Report Issue"
        console.log(`📱 Mobile Update for ${id}: Status=${status}, Reason=${failureReason}`);
        
        const originalShipment = await prisma.shipment.findUnique({ where: { id } });

        const updatedShipment = await prisma.shipment.update({
            where: { id },
            data: {
                status,
                failureReason, // Explicitly saving this field
                ...otherData
            },
        });

        // Send Email if Delivered
        if (originalShipment?.status !== 'Delivered' && status === 'Delivered' && updatedShipment.senderEmail) {
          await sendDeliveryConfirmation(
            updatedShipment.senderEmail,
            updatedShipment.trackingNumber,
            updatedShipment.receiverName
          );
        }

        res.json(updatedShipment);
    } catch (error) {
        console.error("SECURE UPDATE ERROR:", error);
        res.status(500).json({ error: 'Failed to update shipment securely.' });
    }
});

// POST /api/shipments/:id/signature - Upload Signature
router.post('/:id/signature', requireAuth(), async (req, res) => {
  try {
    const { id } = req.params;
    const { signature, trackingNumber } = req.body; 

    if (!signature) return res.status(400).json({ error: 'Signature required.' });

    const uploadResponse = await imagekit.upload({
      file: signature,
      fileName: `${trackingNumber}-signature.png`,
      folder: '/signatures',
    });
    
    const updatedShipment = await prisma.shipment.update({
      where: { id },
      data: {
        signatureUrl: uploadResponse.url,
        status: 'Delivered' // Ensure status is set to Delivered
      },
    });

    res.status(200).json(updatedShipment);
  } catch (error) {
    console.error("SIGNATURE ERROR:", error);
    res.status(500).json({ error: 'Failed to upload signature.' });
  }
});

// DELETE /api/shipments/:id
router.delete('/:id', async (req, res) => {
    try {
        await prisma.shipment.delete({ where: { id: req.params.id } });
        res.status(204).send();
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete shipment' });
    }
});

export default router;