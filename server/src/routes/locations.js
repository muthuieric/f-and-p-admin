import { Router } from 'express';
// --- THIS IS THE FIX ---
// The path is now corrected to point one level up to the src directory.
import prisma from '../db.js';

const router = Router();

// POST /api/locations
// Receives a location update from a driver's mobile app
router.post('/', async (req, res) => {
  try {
    const { latitude, longitude, driverId } = req.body;

    // Basic validation
    if (latitude == null || longitude == null || !driverId) {
      return res.status(400).json({ error: 'Missing required fields: latitude, longitude, and driverId.' });
    }

    // Save the new location to the database
    const location = await prisma.location.create({
      data: {
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        driverId: driverId,
      },
    });

    res.status(201).json({ message: 'Location saved successfully', location });

  } catch (error) {
    console.error("LOCATION UPDATE FAILED:", error);
    // Handle cases where the driverId might not exist
    if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Driver not found.' });
    }
    res.status(500).json({ error: 'Failed to save location.' });
  }
});

export default router;