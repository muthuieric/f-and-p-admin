import { Router } from 'express';
// We use dynamic require for requireAuth/clerkClient to support Node environment
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { requireAuth, clerkClient } = require('@clerk/express');
import prisma from '../db.js';

const router = Router();

/**
 * Helper function to ensure the logged-in Clerk user has a valid local Driver profile.
 */
const findOrCreateDriver = async (clerkId) => {
    // 1. Try to find the driver by their Clerk ID
    let driver = await prisma.driver.findUnique({
        where: { clerkId: clerkId },
    });

    if (driver) {
        return driver;
    }

    // 2. If not found by clerkId, try email linking or creation
    try {
        const clerkUser = await clerkClient.users.getUser(clerkId);
        const email = clerkUser.emailAddresses.find(e => e.id === clerkUser.primaryEmailAddressId)?.emailAddress;
        const name = clerkUser.firstName || "New Driver";
        const phone = clerkUser.phoneNumbers[0]?.phoneNumber || "N/A";

        if (!email) {
            throw new Error("Cannot link driver: Clerk user email not found.");
        }

        driver = await prisma.driver.findUnique({
            where: { email: email.toLowerCase() },
        });

        if (driver) {
            const updatedDriver = await prisma.driver.update({
                where: { id: driver.id },
                data: { clerkId: clerkId },
            });
            console.log(`[AUTH] Linked existing driver by email: ${email}`);
            return updatedDriver;
        }

        driver = await prisma.driver.create({
            data: {
                clerkId: clerkId,
                email: email.toLowerCase(),
                name: name,
                phone: phone,
            },
        });
        console.log(`[AUTH] Created new driver profile: ${email}`);
        return driver;

    } catch (createError) {
        console.error(`[CRITICAL PRISMA ERROR]`, createError);
        throw new Error("Failed to secure driver profile.");
    }
};


// GET /api/drivers/ 
// SECURE ROUTE: Fetches tasks for the LOGGED-IN driver
router.get('/', requireAuth(), async (req, res) => {
  try {
    const clerkId = req.auth.userId; 

    const driver = await findOrCreateDriver(clerkId);

    if (!driver || !driver.id) {
      return res.status(500).json({ error: 'Driver profile missing.' });
    }

    // --- FIXED QUERY ---
    // Removed the "NOT: { status: 'Delivered' }" block.
    // Now it returns ALL tasks assigned to this driver.
    const tasks = await prisma.shipment.findMany({
      where: {
        driverId: driver.id, 
      },
      orderBy: {
        createdAt: 'desc', // Changed to 'desc' so newest tasks (or most recently added) appear first
      },
    });
    
    res.set('X-Driver-ID', driver.id);
    res.json(tasks);

  } catch (error) {
    console.error("Failed to fetch driver tasks:", error);
    res.status(500).json({ error: error.message || 'Failed to process request.' }); 
  }
});


// NEW ADMIN ROUTE: GET /api/drivers/list-all
router.get('/list-all', async (req, res) => {
    try {
        const drivers = await prisma.driver.findMany({
            orderBy: { createdAt: 'desc' },
            include: { Vehicle: true },
        });
        res.json(drivers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch drivers.' });
    }
});


// GET /api/drivers/my-tasks (Redirect)
router.get('/my-tasks', requireAuth(), (req, res) => {
    res.redirect(307, '/api/drivers'); 
});


// POST /api/drivers - Create a new driver
router.post('/', async (req, res) => {
    try {
        const { name, phone, status, email } = req.body;
        
        if (!name || !phone || !email) {
            return res.status(400).json({ error: 'Required fields missing' });
        }

        const newDriver = await prisma.driver.create({
            data: { 
                clerkId: `manual_${new Date().getTime()}`, 
                name, 
                phone, 
                status, 
                email: email.toLowerCase() 
            },
        });
        res.status(201).json(newDriver);

    } catch (error) {
        console.error("CREATE DRIVER FAILED:", error);
        if (error.code === 'P2002') {
            return res.status(409).json({ error: 'Driver already exists.' });
        }
        res.status(500).json({ error: 'Failed to create driver' });
    }
});

// PUT /api/drivers/:id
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

// DELETE /api/drivers/:id
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.driver.delete({
            where: { id },
        });
        res.status(204).send(); 
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete driver' });
    }
});

export default router;