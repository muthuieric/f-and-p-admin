import { Router } from 'express';
import prisma from '../../src/db.js';

const router = Router();

// GET /api/routes - Get all routes
router.get('/', async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json(routes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch routes' });
  }
});

// NOTE: We can add POST, PUT, DELETE endpoints later if dynamic route management is needed.

export default router;
