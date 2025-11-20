import { Router } from 'express';
import prisma from '../db.js'; 

const router = Router();

// Helper function to get date filter based on range
const getDateFilter = (range) => {
  const now = new Date();
  
  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0); // Start of today 00:00
    return { gte: start };
  }
  
  if (range === 'week') {
    const start = new Date(now);
    start.setDate(now.getDate() - 7); // Last 7 days
    return { gte: start };
  }
  
  if (range === 'month') {
    const start = new Date(now);
    start.setMonth(now.getMonth() - 1); // Last 30 days
    return { gte: start };
  }
  
  if (range === 'year') {
     const start = new Date(now);
     start.setFullYear(now.getFullYear() - 1);
     return { gte: start };
  }

  return undefined; // 'all' returns undefined (no filter)
};

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    const { range } = req.query;
    
    // 1. Calculate the Date Filter based on user selection
    const dateFilter = getDateFilter(range);

    // 2. Build the where clause. 
    // Note: For "Total Shipments", we filter by createdAt.
    // For Statuses (Delivered), we usually filter by updatedAt, but for simplicity 
    // in a dashboard summary, filtering everything by createdAt or updatedAt is common.
    // Here we use createdAt for volume stats.
    const whereCondition = dateFilter ? { createdAt: dateFilter } : {};

    // 3. Perform queries in parallel
    const [
      totalShipments,
      inTransitCount,
      activeDrivers, // Drivers usually aren't filtered by date, just status
      operationalVehicles, // Vehicles usually aren't filtered by date
      deliveredCount,
      delayedCount,
      pendingCount,
      recentShipments // <--- NEW: Fetch actual list
    ] = await Promise.all([
      prisma.shipment.count({ where: whereCondition }),
      prisma.shipment.count({ where: { ...whereCondition, status: 'In Transit' } }),
      prisma.driver.count({ where: { status: 'Active' } }),
      prisma.vehicle.count({ where: { status: 'Operational' } }),
      prisma.shipment.count({ where: { ...whereCondition, status: 'Delivered' } }),
      prisma.shipment.count({ where: { ...whereCondition, status: 'Delayed' } }),
      prisma.shipment.count({ where: { ...whereCondition, status: 'Pending' } }),
      
      // Fetch the 5 most recent DELIVERED items for the list
      prisma.shipment.findMany({
        where: { status: 'Delivered' }, // You can remove this line if you want ALL recent activity
        take: 5,
        orderBy: { updatedAt: 'desc' }, // Get the newest first
        select: {
          id: true,
          trackingNumber: true,
          destination: true,
          updatedAt: true,
          status: true
        }
      })
    ]);

    res.json({
      totalShipments,
      inTransitCount,
      activeDrivers,
      operationalVehicles,
      deliveredCount,
      delayedCount,
      pendingCount,
      recentShipments // Sending the array to frontend
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
  }
});

export default router;