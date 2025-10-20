import { Router } from 'express';
import prisma from '../../src/db.js';

const router = Router();

// GET /api/vehicles - Get all vehicles
router.get('/', async (req, res) => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      orderBy: { createdAt: 'desc' },
      include: { driver: true }, // Also fetch the driver assigned to the vehicle
    });
    res.json(vehicles);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch vehicles' });
  }
});

// POST /api/vehicles - Create a new vehicle
router.post('/', async (req, res) => {
  try {
    const { licensePlate, type, status, driverId } = req.body;
    
    if (!licensePlate || !type) {
        return res.status(400).json({ error: 'License plate and type are required fields' });
    }

    const newVehicle = await prisma.vehicle.create({
      data: { 
        licensePlate, 
        type, 
        status,
        driverId: driverId || null // Handle optional driver assignment
      },
    });
    res.status(201).json(newVehicle);
  } catch (error) {
    // Handle specific error for unique license plate
    if (error.code === 'P2002' && error.meta?.target?.includes('licensePlate')) {
        return res.status(409).json({ error: 'A vehicle with this license plate already exists.' });
    }
    res.status(500).json({ error: 'Failed to create vehicle' });
  }
});

// PUT /api/vehicles/:id - Update a vehicle
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { licensePlate, type, status, driverId } = req.body;
        
        const updatedVehicle = await prisma.vehicle.update({
            where: { id },
            data: { 
              licensePlate, 
              type, 
              status,
              driverId: driverId !== undefined ? driverId : null 
            },
        });
        res.json(updatedVehicle);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update vehicle' });
    }
});

// DELETE /api/vehicles/:id - Delete a vehicle
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.vehicle.delete({
            where: { id },
        });
        res.status(204).send(); // No content
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete vehicle' });
    }
});

export default router;
