// Dominio: reglas de inventario y transferencias entre tiendas (sin I/O).
import { AppError } from '../../../shared/http/asyncHandler.js';

export const newLocalUpyaId = () => 'local-' + Date.now();

export const requireSerial = (serialNumber) => {
  if (!serialNumber) throw new AppError('Serial number is required', 400);
  return serialNumber;
};

// Una transferencia necesita tienda destino, al menos un equipo y el usuario que la realiza.
export const validateTransfer = ({ destStoreId, inventoryIds, userId }) => {
  if (!destStoreId || !Array.isArray(inventoryIds) || inventoryIds.length === 0) {
    throw new AppError('Destination store ID and inventory IDs are required', 400);
  }
  if (!userId) throw new AppError('User ID is required', 400);
};

// Si el tenant tiene Tienda Central, solo ella puede originar transferencias.
export const assertCanOriginate = (centralStore, originStoreId) => {
  if (centralStore && String(centralStore.id) !== String(originStoreId)) {
    throw new AppError(`La tienda origen seleccionada no está autorizada para generar transferencias. Solo la Tienda Central (${centralStore.name}) puede originar transferencias en este tenant.`, 403);
  }
};

export const validateAssign = ({ sellerId, inventoryIds }) => {
  if (!sellerId || !Array.isArray(inventoryIds)) throw new AppError('Seller ID and inventory IDs are required', 400);
};

export const validateUnassign = ({ inventoryIds }) => {
  if (!Array.isArray(inventoryIds) || inventoryIds.length === 0) throw new AppError('Inventory IDs are required', 400);
};

// Mensajes de reversión (se responden como 500, igual que antes).
export const TRANSFER_NOT_FOUND = 'Transferencia no encontrada';
export const TRANSFER_ALREADY_REVERTED = 'La transferencia ya ha sido revertida';
