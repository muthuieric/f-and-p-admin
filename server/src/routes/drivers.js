import { Router } from 'express';
import prisma from '../../src/db.js';

const router = Router();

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
    const { name, phone, status } = req.body;
    
    if (!name || !phone) {
        return res.status(400).json({ error: 'Name and phone are required fields' });
    }

    const newDriver = await prisma.driver.create({
      data: { name, phone, status },
    });
    res.status(201).json(newDriver);
  } catch (error) {
    // Handle specific error for unique phone number
    if (error.code === 'P2002' && error.meta?.target?.includes('phone')) {
        return res.status(409).json({ error: 'A driver with this phone number already exists.' });
    }
    res.status(500).json({ error: 'Failed to create driver' });
  }
});

// PUT /api/drivers/:id - Update a driver
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, phone, status } = req.body;
        
        const updatedDriver = await prisma.driver.update({
            where: { id },
            data: { name, phone, status },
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
