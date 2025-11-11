import { Router } from 'express';
import prisma from '../db.js';
import imagekit from '../imagekit.js';
import { sendDeliveryConfirmation } from '../email.js';

const router = Router();

// GET /api/shipments - Get all shipments
router.get('/', async (req, res) => {
  try {
    const shipments = await prisma.shipment.findMany({
      orderBy: { createdAt: 'desc' },
      // --- THIS IS THE FIX ---
      // We have removed the 'include' to make this query much faster
      // and prevent the 20-second timeout.
    });
    res.json(shipments);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch shipments' });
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

// PUT /api/shipments/:id - Update a shipment
router.put('/:id', async (req, res) => {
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
        res.status(500).json({ error: 'Failed to update shipment' });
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
router.post('/:id/signature', async (req, res) => {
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