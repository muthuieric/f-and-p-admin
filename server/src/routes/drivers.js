import { Router } from 'express';
import prisma from '../db.js'; // <-- This path is now correct

const router = Router();

// GET /api/drivers/by-email/:email
router.get('/by-email/:email', async (req, res) => {
  try {
    const { email } = req.params;
    const driver = await prisma.driver.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!driver) {
      return res.status(404).json({ error: 'Driver profile not found.' });
    }
    res.json(driver);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch driver profile.' });
  }
});

// GET /api/drivers - Get all drivers
router.get('/', async (req, res) => {
  try {
    const drivers = await prisma.driver.findMany({
      orderBy: { createdAt: 'desc' },
      include: { Vehicle: true }, // Also fetch the vehicle assigned to the driver
    });
    res.json(drivers);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch drivers' });
  }
});

// POST /api/drivers - Create a new driver
router.post('/', async (req, res) => {
  try {
    const { name, phone, status, email } = req.body;
    
    if (!name || !phone || !email) {
        return res.status(400).json({ error: 'Name, phone, and email are required fields' });
    }

    const newDriver = await prisma.driver.create({
      data: { name, phone, status, email: email.toLowerCase() },
    });
    res.status(201).json(newDriver);
  } catch (error) {
    console.error("CREATE DRIVER FAILED:", error);
    if (error.code === 'P2002') {
        return res.status(409).json({ error: 'A driver with this phone or email already exists.' });
    }
    res.status(500).json({ error: 'Failed to create driver', details: error.message });
  }
});

// PUT /api/drivers/:id - Update a driver
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, phone, status, email } = req.body;
        
        const updatedDriver = await prisma.driver.update({
            where: { id },
            data: { name, phone, status, email: email ? email.toLowerCase() : undefined },
        });
        res.json(updatedDriver);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update driver' });
    }
});

// DELETE /api/drivers/:id - Delete a driver
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.driver.delete({
            where: { id },
        });
        res.status(204).send(); // No content
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete driver' });
    }
});

export default router;