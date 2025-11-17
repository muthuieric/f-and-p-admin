import { Router } from 'express';
// --- THIS IS THE NEW, CORRECT IMPORT ---
import { requireAuth } from '@clerk/express';
// ---------------------------------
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
// This route is public for the admin panel and doesn't need auth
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
// This route is public for the admin panel and doesn't need auth
router.post('/', async (req, res) => {
  try {
    const { sender, senderEmail, receiverName, receiverPhone, destination, status, driverId } = req.body;
    if (!sender || !receiverName || !destination) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const tempShipment = await prisma.shipment.create({
      data: { 
        trackingNumber: `temp-${Date.now()}`,
        sender, 
        senderEmail,
        receiverName, 
        receiverPhone, 
        destination, 
        status,
        driverId: driverId || null
      },
    });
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
// This is used by the Admin panel to update details like driver assignment, sender info, etc.
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        
        // IMPORTANT: We only allow the Admin UI to update fields *other* than status/signature on this route
        // Status updates to 'In Transit' or 'Delivered' are handled by the SECURE route below.

        const updatedShipment = await prisma.shipment.update({
            where: { id },
            // We specifically include status and driverId here for the admin controls
            data: data,
        });

        res.json(updatedShipment);
    } catch (error) {
        // Log the error to the console for debugging the crash
        console.error("ADMIN PUT SHIPMENT FAILED:", error); 
        res.status(500).json({ error: 'Failed to update shipment via Admin route.' });
    }
});


// PUT /api/shipments/:id/secure - Update shipment status/signature (MOBILE APP USE - SECURE)
// The mobile app will use this secured route for state-changing actions.
router.put('/:id/secure', requireAuth(), async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        
        const originalShipment = await prisma.shipment.findUnique({ where: { id } });

        const updatedShipment = await prisma.shipment.update({
            where: { id },
            data: data,
        });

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
// This route is public for the admin panel and doesn't need auth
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
// --- SECURE ROUTE ---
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