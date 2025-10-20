import { Router } from 'express';
import prisma from '../../src/db.js';

const router = Router();

// GET /api/track/:trackingNumber - Get a shipment's status by its tracking number
router.get('/:trackingNumber', async (req, res) => {
  try {
    const { trackingNumber } = req.params;

    // --- THIS IS THE NEW DEBUGGING STEP ---
    // Log the exact tracking number the server is receiving.
    console.log(`Searching for tracking number: "${trackingNumber}"`);
    
    const shipment = await prisma.shipment.findFirst({
      where: { 
        trackingNumber: {
          // We will also trim any whitespace from the input as a safety measure
          equals: trackingNumber.trim(), 
          mode: 'insensitive'
        }
       },
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment with this tracking number not found.' });
    }

    // We only return the data that is safe for the public to see.
    res.json({
      trackingNumber: shipment.trackingNumber,
      status: shipment.status,
      destination: shipment.destination,
      createdAt: shipment.createdAt,
      updatedAt: shipment.updatedAt,
      delivered: shipment.status === 'Delivered',
    });

  } catch (error) {
    console.error("TRACKING ERROR:", error);
    res.status(500).json({ error: 'Failed to track shipment.' });
  }
});

export default router;

