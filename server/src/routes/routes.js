import { Router } from 'express';
import prisma from '../db.js';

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

export default router;