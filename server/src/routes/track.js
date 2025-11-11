import { Router } from 'express';
import prisma from '../db.js'; // <-- This path is now correct

const router = Router();

// GET /api/track/:trackingNumber - Get a shipment's status by its tracking number
router.get('/:trackingNumber', async (req, res) => {
  try {
    const { trackingNumber } = req.params;

    console.log(`Searching for tracking number: "${trackingNumber}"`);
    
    const shipment = await prisma.shipment.findFirst({
      where: { 
        trackingNumber: {
          equals: trackingNumber.trim(), 
          mode: 'insensitive'
        }
       },
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment with this tracking number not found.' });
    }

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