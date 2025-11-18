import { Router } from 'express';
import prisma from '../db.js'; // <-- This path is now correct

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
    console.error("GET VEHICLES FAILED:", error);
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
    console.error("CREATE VEHICLE FAILED:", error);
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
        
        // --- ROBUST DRIVER ID SANITIZATION AND VALIDATION ---
        // Sanitize incoming ID to be null if it's 'unassigned' or empty
        let newDriverId = (driverId && driverId !== 'unassigned') ? driverId : null;

        if (newDriverId) {
            // Check if the provided driver ID actually exists in the Driver table.
            const driverExists = await prisma.driver.findUnique({
                where: { id: newDriverId },
                select: { id: true },
            });
            
            if (!driverExists) {
                // If the driver ID is invalid or non-existent, treat it as unassigned.
                console.warn(`[VEHICLE ASSIGNMENT WARNING] Driver ID ${newDriverId} not found in database. Treating as unassigned.`);
                newDriverId = null; // Set to null to avoid P2003 error
            } else {
                // Pre-assignment check: Clear old assignment if the driver is already assigned elsewhere.
                const existingAssignment = await prisma.vehicle.findFirst({
                    where: { driverId: newDriverId, NOT: { id: id } }, // Exclude the current vehicle
                });

                if (existingAssignment) {
                    // Unassign the driver from the previous vehicle
                    await prisma.vehicle.update({
                        where: { id: existingAssignment.id },
                        data: { driverId: null },
                    });
                    console.log(`[VEHICLE ASSIGNMENT] Cleared old assignment for Driver ${newDriverId.slice(-6).toUpperCase()} from Vehicle ${existingAssignment.id.slice(-6).toUpperCase()}`);
                }
            }
        }
        // --- END ROBUST VALIDATION ---

        const updatedVehicle = await prisma.vehicle.update({
            where: { id },
            data: { 
              licensePlate, 
              type, 
              status,
              // Use the validated/sanitized ID (which is null or a valid ID)
              driverId: newDriverId 
            },
        });
        res.json(updatedVehicle);
    } catch (error) {
        // Log the detailed error to the console for easier debugging
        console.error("UPDATE VEHICLE FAILED:", error);
        
        if (error.code === 'P2003') {
            return res.status(409).json({ error: 'Conflict: Foreign key constraint violated. Driver ID may be invalid or missing.' });
        }
        if (error.code === 'P2002') {
             return res.status(409).json({ error: `Conflict: ${error.meta.target} already exists.` });
        }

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