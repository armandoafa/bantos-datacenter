// Casos de uso de usuarios. Dependen de un repositorio y de un `hasher` (puerto) inyectados.
import { AppError } from '../../../shared/http/asyncHandler.js';
import {
  isRestrictedRole, cleanUsername, normalizeScopeRole, newLocalUpyaId,
  duplicateUserError, registeredUserError, transfersBlockError,
} from '../domain/user.js';

export const createUserService = (repo, hasher) => ({
  list: (tenantId, { role, userId }) =>
    repo.list(tenantId, isRestrictedRole(role) ? userId : null),

  async create(tenantId, input) {
    const username = cleanUsername(input.username);
    if (await repo.existsByUsername(username)) throw duplicateUserError(username);
    const passwordHash = input.password ? await hasher.hash(input.password) : null;
    try {
      const id = await repo.create({
        tenantId, username, passwordHash, upyaId: newLocalUpyaId(),
        contactName: input.contact_name || null, email: input.email || null,
        scope: input.org_id ? { orgId: input.org_id, role: normalizeScopeRole(input.scope_role) } : null,
      });
      return { success: true, id };
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw registeredUserError(input.username);
      throw e;
    }
  },

  async update(tenantId, id, input) {
    await repo.update({
      tenantId, id,
      contactName: input.contact_name, email: input.email,
      passwordHash: input.password ? await hasher.hash(input.password) : null,
      scope: input.org_id ? { orgId: input.org_id, role: normalizeScopeRole(input.scope_role) } : null,
    });
    return { success: true };
  },

  async remove(tenantId, id) {
    if (!(await repo.ownedBy(id, tenantId))) throw new AppError('Usuario no encontrado.', 404);
    const n = await repo.countTransfers(id);
    if (n > 0) throw transfersBlockError(n);
    await repo.removeKeepingHistory(id, tenantId);
    return { success: true };
  },
});
