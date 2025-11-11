import { Router } from 'express';
import prisma from '../db.js'; // <-- This path is now correct

const router = Router();

// GET /api/dashboard/stats - Get key statistics for the dashboard
router.get('/stats', async (req, res) => {
  try {
    // Perform all database queries in parallel for efficiency
    const [
      totalShipments,
      inTransitCount,
      activeDrivers,
      operationalVehicles,
      deliveredCount,
      delayedCount,
      pendingCount,
    ] = await Promise.all([
      prisma.shipment.count(),
      prisma.shipment.count({ where: { status: 'In Transit' } }),
      prisma.driver.count({ where: { status: 'Active' } }),
      prisma.vehicle.count({ where: { status: 'Operational' } }),
      prisma.shipment.count({ where: { status: 'Delivered' } }),
      prisma.shipment.count({ where: { status: 'Delayed' } }),
      prisma.shipment.count({ where: { status: 'Pending' } }),
    ]);

    res.json({
      totalShipments,
      inTransitCount,
      activeDrivers,
      operationalVehicles,
      deliveredCount,
      delayedCount,
      pendingCount,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
  }
});

export default router;