import { Router } from 'express';
import { z } from 'zod';
import { badRequest } from '../lib/errors.js';
import { audit } from '../services/audit.js';

const userId = z.string().regex(/^user_\w+$/, 'Invalid user id');

export function usersRouter({ prisma, requireRole, users, drivers, realtime }) {
  const router = Router();
  router.use(requireRole('admin'));

  async function setRole(req, id, role) {
    if (id === req.actor.userId) throw badRequest('OWN_ROLE', "You can't change your own role. Ask another admin.");
    await users.setRole(id, role);
    if (role === 'driver') await drivers.ensure(id);
    await audit(prisma, req, 'user.role_changed', 'user', id, { role });
    realtime.disconnectUser(id); // reconnects with the new permissions
  }

  router.post('/set-role', async (req, res) => {
    const { id, role } = z.object({ id: userId, role: z.enum(['admin', 'driver', 'customer']) }).parse(req.body);
    await setRole(req, id, role === 'customer' ? null : role); // no role means customer
    res.json({ success: true, role });
  });
  router.post('/remove-role', async (req, res) => {
    const { id } = z.object({ id: userId }).parse(req.body);
    await setRole(req, id, null);
    res.json({ success: true, role: null });
  });
  return router;
}
