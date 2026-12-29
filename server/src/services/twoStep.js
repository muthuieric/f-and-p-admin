import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomInt } from 'node:crypto';
import { ApiError, badRequest, conflict, twoStepRequired } from '../lib/errors.js';
import { Quota } from '../lib/quota.js';
import { base32, matchCounter, newSecret } from '../lib/totp.js';
import { audit } from './audit.js';

const SESSION_MS = 12 * 3_600_000; // a working day
const RECOVERY_CODES = 8;
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O, 1/I/L
const MINUTES = 60_000;

/** Encrypts the authenticator secrets, so a copy of the database can't make codes. */
export function createVault(secret) {
  const key = (use) => Buffer.from(hkdfSync('sha256', secret ?? '', '', `two-step ${use}`, 32));
  const encryptKey = key('encrypt');
  const hashKey = key('recovery');
  return {
    // Tied to the user, so one admin's row can't be copied over another's
    seal(plain, userId) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', encryptKey, iv).setAAD(Buffer.from(userId));
      const body = Buffer.concat([cipher.update(plain), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
    },
    open(sealed, userId) {
      const raw = Buffer.from(sealed, 'base64');
      const decipher = createDecipheriv('aes-256-gcm', encryptKey, raw.subarray(0, 12)).setAAD(Buffer.from(userId)).setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    },
    hash: (code, userId) => createHmac('sha256', hashKey).update(`${userId}:${code}`).digest('base64url'),
  };
}

const newRecoveryCode = () => Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const wrongCode = () => badRequest('WRONG_CODE', "That code isn't right. Wait for a new one in your authenticator app and try again.");

/** Authenticator app codes for admins. A sign-in counts only after it has entered one. */
export function createTwoStepService({ prisma, config, realtime }) {
  const vault = createVault(config.TWO_STEP_SECRET);
  // Per admin and not per sign-in, or every new sign-in would bring new guesses
  const quick = new Quota({ limit: 5, windowMs: 15 * MINUTES });
  const daily = new Quota({ limit: 30, windowMs: 24 * 60 * MINUTES });

  function takeAttempt(userId) {
    if (quick.take(userId) && daily.take(userId)) return;
    throw new ApiError(429, 'RATE_LIMITED', 'Too many wrong codes. Wait 15 minutes and try again.');
  }
  const attemptWorked = (userId) => { quick.giveBack(userId); daily.giveBack(userId); };

  function secretOf(row) {
    try {
      return vault.open(row.secret, row.userId);
    } catch (cause) {
      // Never treated as "not set up": that would let anyone set it up again
      throw Object.assign(new ApiError(503, 'TWO_STEP_UNREADABLE', 'Two-step sign-in is not working because the server secret changed. Put the old TWO_STEP_SECRET back, or reset this admin on the server.'), { cause });
    }
  }

  /** Accepts a code once. Of two requests with the same code, one is refused. */
  async function useCode(row, code) {
    const counter = matchCounter(secretOf(row), code);
    if (counter == null) return false;
    const { count } = await prisma.twoStep.updateMany({ where: { userId: row.userId, secret: row.secret, lastCounter: { lt: counter } }, data: { lastCounter: counter } });
    return count === 1;
  }

  async function openSession({ userId, sessionId }) {
    if (!sessionId) throw badRequest('NO_SESSION', 'Sign out and in again, then enter the code.');
    const expiresAt = new Date(Date.now() + SESSION_MS);
    await prisma.twoStepSession.upsert({ where: { sessionId }, update: { userId, expiresAt }, create: { sessionId, userId, expiresAt } });
    realtime.disconnectUser(userId); // reconnects, now with live updates
  }

  async function verifiedUntil({ userId, sessionId }) {
    if (!config.ADMIN_TWO_STEP) return new Date(Date.now() + SESSION_MS);
    if (!sessionId) return null;
    const row = await prisma.twoStepSession.findUnique({ where: { sessionId } });
    return row && row.userId === userId && row.expiresAt > new Date() ? row.expiresAt : null;
  }

  return {
    verifiedUntil,
    async assertVerified(actor) {
      if (!(await verifiedUntil(actor))) throw twoStepRequired();
    },

    async status(actor) {
      if (!config.ADMIN_TWO_STEP) return { required: false, enabled: false, verified: true, recoveryCodesLeft: 0 };
      const row = await prisma.twoStep.findUnique({ where: { userId: actor.userId } });
      const verified = Boolean(await verifiedUntil(actor));
      return { required: true, enabled: Boolean(row?.confirmedAt), verified, recoveryCodesLeft: verified ? row?.recoveryCodes.length ?? 0 : null };
    },

    /** Starts over each time, until a first code proves that the app has the secret. */
    async setup({ userId }) {
      const secret = newSecret();
      const sealed = vault.seal(secret, userId);
      await prisma.twoStep.createMany({ data: [{ userId, secret: sealed }], skipDuplicates: true });
      const { count } = await prisma.twoStep.updateMany({ where: { userId, confirmedAt: null }, data: { secret: sealed, lastCounter: 0 } });
      if (!count) throw conflict('ALREADY_SET_UP', 'Two-step sign-in is already set up. Enter a code from your authenticator app.');
      const text = base32(secret);
      return { secret: text, uri: `otpauth://totp/${encodeURIComponent('F&P Courier')}:admin?secret=${text}&issuer=${encodeURIComponent('F&P Courier')}&algorithm=SHA1&digits=6&period=30` };
    },

    async confirm(ctx, code) {
      const { actor } = ctx;
      takeAttempt(actor.userId);
      const row = await prisma.twoStep.findUnique({ where: { userId: actor.userId } });
      if (!row || row.confirmedAt) throw conflict('NOTHING_TO_CONFIRM', 'Reload the page and try again.');
      if (!(await useCode(row, code))) throw wrongCode();
      const codes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode);
      await prisma.$transaction(async (tx) => {
        const { count } = await tx.twoStep.updateMany({
          where: { userId: actor.userId, secret: row.secret, confirmedAt: null },
          data: { confirmedAt: new Date(), recoveryCodes: codes.map((c) => vault.hash(c, actor.userId)) },
        });
        if (!count) throw conflict('NOTHING_TO_CONFIRM', 'Reload the page and try again.');
        await audit(tx, ctx, 'two_step.enabled', 'user', actor.userId);
      });
      attemptWorked(actor.userId);
      await openSession(actor);
      return { recoveryCodes: codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`) };
    },

    async verify(ctx, input) {
      const { actor } = ctx;
      takeAttempt(actor.userId);
      const row = await prisma.twoStep.findUnique({ where: { userId: actor.userId } });
      if (!row?.confirmedAt) throw conflict('NOT_SET_UP', 'Set up two-step sign-in first.');
      const code = input.replace(/[\s-]/g, '').toUpperCase();
      const recovery = !/^\d{6}$/.test(code);
      if (recovery) {
        const hash = vault.hash(code, actor.userId);
        const used = await prisma.$executeRaw`UPDATE "TwoStep" SET "recoveryCodes" = array_remove("recoveryCodes", ${hash}) WHERE "userId" = ${actor.userId} AND ${hash} = ANY("recoveryCodes")`;
        if (!used) throw wrongCode();
      } else if (!(await useCode(row, code))) throw wrongCode();
      attemptWorked(actor.userId);
      await openSession(actor);
      await audit(prisma, ctx, recovery ? 'two_step.recovery_code_used' : 'two_step.verified', 'user', actor.userId);
    },

    /** Removes a former admin's set-up. */
    forget: (userId) => prisma.twoStep.deleteMany({ where: { userId } }),

    async reset(ctx, userId) {
      await prisma.$transaction([
        prisma.twoStep.deleteMany({ where: { userId } }), // and its sessions
        audit(prisma, ctx, 'two_step.reset', 'user', userId),
      ]);
      realtime.disconnectUser(userId);
    },
  };
}
