import { Router } from 'express';
// We use dynamic require for requireAuth/clerkClient to support Node environment
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { requireAuth, clerkClient } = require('@clerk/express');
import prisma from '../db.js';

const router = Router();

/**
 * Helper function to ensure the logged-in Clerk user has a valid local Driver profile.
 * It handles finding by clerkId, finding by email, and creating a new profile.
 * @param {string} clerkId - The Clerk user ID.
 * @returns {Promise<Driver>} The local driver profile object.
 */
const findOrCreateDriver = async (clerkId) => {
    // 1. Try to find the driver by their Clerk ID (ideal case)
    let driver = await prisma.driver.findUnique({
        where: { clerkId: clerkId },
    });

    if (driver) {
        return driver;
    }

    // --- If not found by clerkId, proceed to find/create ---
    try {
        const clerkUser = await clerkClient.users.getUser(clerkId);
        const email = clerkUser.emailAddresses.find(e => e.id === clerkUser.primaryEmailAddressId)?.emailAddress;
        const name = clerkUser.firstName || "New Driver";
        const phone = clerkUser.phoneNumbers[0]?.phoneNumber || "N/A";

        if (!email) {
            throw new Error("Cannot link driver: Clerk user email not found.");
        }

        // 2. Attempt to find by email if clerkId was missing.
        driver = await prisma.driver.findUnique({
            where: { email: email.toLowerCase() },
        });

        if (driver) {
            // Driver found by email, but the clerkId was missing. Link the Clerk ID now.
            const updatedDriver = await prisma.driver.update({
                where: { id: driver.id },
                data: { clerkId: clerkId },
            });
            console.log(`[AUTH] Successfully linked existing driver profile by email for Clerk ID: ${clerkId}`);
            return updatedDriver;
        }

        // 3. If still not found (truly new user), create the profile
        driver = await prisma.driver.create({
            data: {
                clerkId: clerkId,
                email: email.toLowerCase(),
                name: name,
                phone: phone,
            },
        });
        console.log(`[AUTH] Successfully created new local driver profile for Clerk ID: ${clerkId}`);
        return driver;

    } catch (createError) {
        // Log the error and rethrow the failure message
        console.error(`[CRITICAL PRISMA ERROR] Failed to find, link, or create driver for Clerk ID ${clerkId}. Error Details:`, createError);
        throw new Error("Failed to secure driver profile in database. Ensure the email is unique or the profile exists.");
    }
};


// GET /api/drivers/ 
// SECURE ROUTE: Fetches tasks for the LOGGED-IN driver (Mobile App use)
router.get('/', requireAuth(), async (req, res) => {
  try {
    const clerkId = req.auth.userId; 

    // Find the driver profile (will now find or create/link correctly)
    const driver = await findOrCreateDriver(clerkId);

    if (!driver || !driver.id) {
      return res.status(500).json({ error: 'Internal Server Error: Driver profile could not be retrieved.' });
    }

    const tasks = await prisma.shipment.findMany({
      where: {
        driverId: driver.id, // Use the local DB ID to filter tasks
        NOT: {
          status: 'Delivered',
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
    
    // IMPORTANT: Set a custom header to pass the driver ID back to the mobile app
    res.set('X-Driver-ID', driver.id);

    // Return tasks as the body
    res.json(tasks);

  } catch (error) {
    // This catches errors from findOrCreateDriver and prisma.shipment.findMany
    console.error("Failed to fetch driver tasks:", error);
    // Returning a 500 status and the error message from the try block
    res.status(500).json({ error: error.message || 'Failed to process driver request.' }); 
  }
});


// NEW ADMIN ROUTE: GET /api/drivers/list-all
// UNSECURED: Designed for the Admin Web Panel to get ALL driver data.
router.get('/list-all', async (req, res) => {
    try {
        const drivers = await prisma.driver.findMany({
            orderBy: { createdAt: 'desc' },
            include: { Vehicle: true },
        });
        res.json(drivers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch all drivers for admin.' });
    }
});


// GET /api/drivers/my-tasks (Redirect/Placeholder)
// This route is now a redirect to the base route.
router.get('/my-tasks', requireAuth(), (req, res) => {
    res.redirect(307, '/api/drivers'); 
});


// POST /api/drivers - Create a new driver (Used by Admin UI)
// Note: This needs to be secured if using Clerk user roles.
router.post('/', async (req, res) => {
    try {
        const { name, phone, status, email } = req.body;
        
        if (!name || !phone || !email) {
            return res.status(400).json({ error: 'Name, phone, and email are required fields' });
        }

        // For simplicity, we create a temporary clerkId for manual entries.
        // A better flow links to existing Clerk users.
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