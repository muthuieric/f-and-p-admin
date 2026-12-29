import { clerkClient, verifyToken } from '@clerk/express';
import { TtlCache } from '../lib/cache.js';
import { forbidden, unauthorized } from '../lib/errors.js';

const ROLES = new Set(['admin', 'driver']);

/**
 * Verifies a Clerk session token and returns { userId, role, sessionId }, or null.
 * `authorizedParties` refuses browser tokens made for another website. The
 * driver app's tokens name no website, and still pass.
 */
export function createClerkAuthenticator(secretKey, authorizedParties) {
  const roles = new TtlCache({ max: 5000 });
  return async function authenticateToken(token) {
    if (!token) return null;
    let claims;
    try {
      claims = await verifyToken(token, { secretKey, authorizedParties });
    } catch {
      return null;
    }
    // The role is normally a custom session claim. If the Clerk session token is
    // not customised, read it from the user's public metadata instead.
    let role = claims.metadata?.role;
    if (claims.metadata === undefined) {
      role = await roles.wrap(claims.sub, 60_000, async () => (await clerkClient.users.getUser(claims.sub)).publicMetadata?.role);
    }
    return { userId: claims.sub, sessionId: claims.sid, role: ROLES.has(role) ? role : 'customer' };
  };
}

export function bearerToken(req) {
  return /^Bearer (.+)$/i.exec(req.get('authorization') ?? '')?.[1] ?? null;
}

/**
 * requireRole() accepts any signed-in user; requireRole('admin') only admins.
 * An admin must also have entered an authenticator code, whatever the page.
 * Only the pages that ask for that code use requireRole.beforeTwoStep.
 */
export function createRequireRole(authenticateToken, twoStep) {
  const guard = (allowed, checkCode) => async (req, _res, next) => {
    const actor = await authenticateToken(bearerToken(req));
    if (!actor) throw unauthorized();
    if (allowed.length && !allowed.includes(actor.role)) throw forbidden();
    if (checkCode && actor.role === 'admin') await twoStep.assertVerified(actor);
    req.actor = actor;
    next();
  };
  const requireRole = (...allowed) => guard(allowed, true);
  requireRole.beforeTwoStep = (...allowed) => guard(allowed, false);
  return requireRole;
}
