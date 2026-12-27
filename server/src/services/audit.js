/** Writes an audit row. Pass a transaction client to make it atomic with the change. */
export const audit = (db, { actor, correlationId }, action, entityType, entityId, metadata) =>
  db.auditLog.create({
    data: { actorId: actor?.userId ?? null, actorRole: actor?.role ?? 'system', action, entityType, entityId, correlationId, metadata },
  });
