// Casos de uso de clientes. `wallet` es un puerto hacia la billetera externa (Dynamicore).
import { AppError } from '../../../shared/http/asyncHandler.js';
import {
  requireTenant, newClientId, newClientNumber, fullName, visibilityFor, toNumericId,
  CLIENT_NOT_FOUND, HAS_CONTRACTS, HAS_PAYMENTS,
} from '../domain/client.js';

export const createClientService = (repo, wallet) => ({
  list: (tenantId, q) => repo.list(tenantId, visibilityFor(q)),

  async documents(tenantId, id) {
    requireTenant(tenantId);
    const docs = await repo.documents(toNumericId(id), id, tenantId);
    if (!docs) throw new AppError('Client not found', 404);
    return docs;
  },

  async create(tenantId, i) {
    requireTenant(tenantId);
    const upyaId = newClientId();
    await repo.insert(tenantId, upyaId, {
      ...i,
      fullName: fullName(i, 'Sin Nombre'),
      number: i.client_number || newClientNumber(),
      signingDate: i.signing_date || new Date(),
    });
    return { success: true, upya_id: upyaId };
  },

  async update(tenantId, id, i) {
    requireTenant(tenantId);
    await repo.update(tenantId, id, toNumericId(id), { ...i, fullName: fullName(i, null) });
    return { success: true };
  },

  async remove(tenantId, id) {
    requireTenant(tenantId);
    const client = await repo.findForDelete(toNumericId(id), id, tenantId);
    if (!client) throw new AppError(CLIENT_NOT_FOUND, 404);
    if ((await repo.countContracts(client, tenantId)) > 0) throw new AppError(HAS_CONTRACTS, 400);
    if ((await repo.countPayments(client, tenantId)) > 0) throw new AppError(HAS_PAYMENTS, 400);
    await repo.remove(client, tenantId);
    return { success: true, message: 'Cliente eliminado correctamente' };
  },

  async ensureWallet(tenantId, id) {
    await wallet.ensure(id, tenantId);
    const c = await repo.walletInfo(id, tenantId);
    return { success: true, dcClientId: c.wallet_client_id, dcAccountId: c.wallet_account_id, clabe: c.clabe };
  },
});
