import { Router } from 'express';
import { requireAuth } from '@clerk/express';
import prisma from '../db.js';
import imagekit from '../imagekit.js';
import { sendDeliveryConfirmation } from '../email.js';

const router = Router();

// GET /api/shipments - OLD ROUTE, now redirects
router.get('/', (req, res) => {
    res.redirect(307, '/api/shipments/list-all');
});

// NEW ADMIN ROUTE: GET /api/shipments/list-all
// UNSECURED: Designed for the Admin Web Panel to get ALL shipment data.
router.get('/list-all', async (req, res) => {
    try {
        const shipments = await prisma.shipment.findMany({
            orderBy: { createdAt: 'desc' },
        });
        res.json(shipments);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch all shipments for admin.' });
    }
});

// GET /api/shipments/:id - Get a single shipment by its ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const shipment = await prisma.shipment.findUnique({
      where: { id },
      include: {
        driver: {
          select: { name: true, id: true }
        }
      }
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    res.json(shipment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch shipment' });
  }
});

// POST /api/shipments - Create a new shipment
// Updated to accept ALL new fields (Sender details, Package info, Payment)
router.post('/', async (req, res) => {
  try {
    const { 
      // Existing
      sender, senderEmail, receiverName, receiverPhone, destination, status, driverId,
      // NEW FIELDS
      senderName, senderPhone, pickupAddress,
      packageType, weight, specialInstructions, paymentMethod
    } = req.body;

    if (!sender || !receiverName || !destination) {
      return res.status(400).json({ error: 'Missing required fields (Sender, Receiver, Destination)' });
    }

    const tempShipment = await prisma.shipment.create({
      data: { 
        trackingNumber: `temp-${Date.now()}`,
        // Map all fields
        sender, 
        senderEmail,
        receiverName, 
        receiverPhone, 
        destination, 
        status: status || 'Pending',
        driverId: driverId || null,
        
        // Save New Fields
        senderName: senderName || sender, // Fallback to account name if real name missing
        senderPhone,
        pickupAddress,
        packageType,
        weight,
        specialInstructions,
        paymentMethod: paymentMethod || 'Prepaid'
      },
    });

    // Generate readable tracking number
    const trackingNumber = `FP${tempShipment.id.slice(-6).toUpperCase()}`;
    const newShipment = await prisma.shipment.update({
        where: { id: tempShipment.id },
        data: { trackingNumber },
    });

    res.status(201).json(newShipment);
  } catch (error) {
    console.error("CREATE SHIPMENT FAILED:", error);
    res.status(500).json({ error: 'Failed to create shipment', details: error.message });
  }
});

// PUT /api/shipments/:id - Update a shipment (ADMIN UI USE - UNSECURED)
// Admin can now update pickup address, weights, etc.
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        
        // Prisma allows us to pass the whole body object. 
        // It will only update fields that exist in the schema and ignore others.
        // However, for safety, we usually destructure, but since this is Admin-only,
        // passing `data` is acceptable if the frontend sends clean data.
        
        const updatedShipment = await prisma.shipment.update({
            where: { id },
            data: data, 
        });

        res.json(updatedShipment);
    } catch (error) {
        console.error("ADMIN PUT SHIPMENT FAILED:", error); 
        res.status(500).json({ error: 'Failed to update shipment via Admin route.' });
    }
});


// PUT /api/shipments/:id/secure - Update shipment status/signature (MOBILE APP USE - SECURE)
router.put('/:id/secure', requireAuth(), async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        
        const originalShipment = await prisma.shipment.findUnique({ where: { id } });

        const updatedShipment = await prisma.shipment.update({
            where: { id },
            data: data,
        });

        // Send Email on Delivery
        if (originalShipment?.status !== 'Delivered' && data.status === 'Delivered' && updatedShipment.senderEmail) {
          await sendDeliveryConfirmation(
            updatedShipment.senderEmail,
            updatedShipment.trackingNumber,
            updatedShipment.receiverName
          );
        }

        res.json(updatedShipment);
    } catch (error) {
        console.error("SECURE PUT SHIPMENT FAILED:", error);
        res.status(500).json({ error: 'Failed to update shipment via Secure route.' });
    }
});


// DELETE /api/shipments/:id - Delete a shipment
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.shipment.delete({
            where: { id },
        });
        res.status(204).send();
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete shipment' });
    }
});

// POST /api/shipments/:id/signature - Upload a signature
router.post('/:id/signature', requireAuth(), async (req, res) => {
  try {
    const { id } = req.params;
    const { signature, trackingNumber } = req.body; 

    if (!signature) {
      return res.status(400).json({ error: 'Signature data is required.' });
    }

    const uploadResponse = await imagekit.upload({
      file: signature,
      fileName: `${trackingNumber}-signature.png`,
      folder: '/signatures',
    });
    
    const updatedShipment = await prisma.shipment.update({
      where: { id },
      data: {
        signatureUrl: uploadResponse.url,
      },
    });

    res.status(200).json({ message: 'Signature uploaded successfully', shipment: updatedShipment });

  } catch (error) {
    console.error("SIGNATURE UPLOAD FAILED:", error);
    res.status(500).json({ error: 'Failed to upload signature.' });
  }
});

export default router;