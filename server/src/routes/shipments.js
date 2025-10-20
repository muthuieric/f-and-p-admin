import { Router } from 'express';
import prisma from '../../src/db.js';
import imagekit from '../../src/imagekit.js'; // Import ImageKit instead of Cloudinary

const router = Router();

// --- Existing GET, POST, PUT, DELETE routes are here ---
// (No changes to the existing routes)
router.get('/', async (req, res) => {
  try {
    const shipments = await prisma.shipment.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(shipments);
  } catch (error) { res.status(500).json({ error: 'Failed to fetch shipments' }); }
});
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const shipment = await prisma.shipment.findUnique({ where: { id } });
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    res.json(shipment);
  } catch (error) { res.status(500).json({ error: 'Failed to fetch shipment' }); }
});
router.post('/', async (req, res) => {
  try {
    const { sender, receiverName, receiverPhone, destination, status } = req.body;
    if (!sender || !receiverName || !destination) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const tempShipment = await prisma.shipment.create({
      data: { 
        trackingNumber: `temp-${Date.now()}`,
        sender, receiverName, receiverPhone, destination, status 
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
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        const updatedShipment = await prisma.shipment.update({ where: { id }, data });
        res.json(updatedShipment);
    } catch (error) { res.status(500).json({ error: 'Failed to update shipment' }); }
});
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.shipment.delete({ where: { id } });
        res.status(204).send();
    } catch (error) { res.status(500).json({ error: 'Failed to delete shipment' }); }
});

// --- THIS IS THE UPDATED ENDPOINT ---
// POST /api/shipments/:id/signature - Upload a signature using ImageKit
router.post('/:id/signature', async (req, res) => {
  try {
    const { id } = req.params;
    const { signature, trackingNumber } = req.body; // The base64 signature string

    if (!signature) {
      return res.status(400).json({ error: 'Signature data is required.' });
    }

    // Upload the image to ImageKit
    const uploadResponse = await imagekit.upload({
      file: signature, // The base64 string
      fileName: `${trackingNumber}-signature.png`,
      folder: '/signatures',
    });
    
    // Save the URL to the database
    const updatedShipment = await prisma.shipment.update({
      where: { id },
      data: {
        signatureUrl: uploadResponse.url, // ImageKit provides a 'url' property
      },
    });

    res.status(200).json({ message: 'Signature uploaded successfully', shipment: updatedShipment });

  } catch (error) {
    console.error("SIGNATURE UPLOAD FAILED:", error);
    res.status(500).json({ error: 'Failed to upload signature.' });
  }
});

export default router;

