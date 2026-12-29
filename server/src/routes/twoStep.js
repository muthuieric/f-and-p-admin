import { Router } from 'express';
import { z } from 'zod';

const code = z.object({ code: z.string().trim().min(6, 'Enter the code').max(20) });

export function twoStepRouter({ requireRole, twoStep }) {
  const router = Router();
  router.use(requireRole.beforeTwoStep('admin'));
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  router.get('/', async (req, res) => res.json(await twoStep.status(req.actor)));
  router.post('/setup', async (req, res) => res.json(await twoStep.setup(req.actor)));
  router.post('/confirm', async (req, res) => res.json(await twoStep.confirm(req, code.parse(req.body).code.replace(/\s/g, ''))));
  router.post('/verify', async (req, res) => {
    await twoStep.verify(req, code.parse(req.body).code);
    res.json({ success: true });
  });
  return router;
}
