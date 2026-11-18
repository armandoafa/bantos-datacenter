// Dominio: catálogo de productos y disponibilidad de stock (sin I/O).

export const newProductId = (d) => d.upya_id || d.productReference || `PROD-${Date.now()}`;

export const buildProduct = (d) => ({
  name: d.name,
  model: d.model || null,
  variant: d.variant || null,
  category: d.category,
  reference: d.productReference,
  lockable: d.lockable,
  manufacturer: d.manufacturer,
  isSerialized: !d.nonSerialized,
  description: d.description,
  status: d.status || 'Active',
  pictureUrl: d.picture_url,
  tac: d.tac,
  build: d.build,
  defaultManagedBy: d.default_managed_by,
  baseValue: d.base_value || 0,
  vatRate: d.vat_rate || 0,
});

// Vendedores/agentes solo ven los productos con stock asignado a ellos.
export const isSellerView = ({ scopeRole, role }) =>
  scopeRole === 'STAFF' || role === 'seller' || role === 'agent' || role === 'assistant';

const words = (s) => s.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter((w) => w.length > 2);

// ¿El modelo del inventario corresponde al nombre del producto? (coincidencia exacta, por inclusión o por palabras clave)
export const matchesProduct = (invModel, prodName) => {
  if (!invModel || !prodName) return false;
  const iM = invModel.toLowerCase();
  const pN = prodName.toLowerCase();
  if (iM === pN || iM.includes(pN) || pN.includes(iM)) return true;
  const pw = words(pN);
  const common = words(iM).filter((w) => pw.includes(w));
  return common.length >= 2 && common.some((w) => /\d/.test(w));
};

// Suma el stock de las filas de inventario (agrupadas por modelo/variante) que corresponden a cada producto.
export const attachStock = (products, inventoryCounts) =>
  products.map((prod) => {
    const pv = (prod.variant || '').trim().toLowerCase();
    const stock = inventoryCounts
      .filter((i) => matchesProduct(i.model, prod.name) && (i.variant || '').trim().toLowerCase() === pv)
      .reduce((acc, i) => acc + i.count, 0);
    return { ...prod, stock_available: stock };
  });

export const inStock = (products) => products.filter((p) => p.stock_available > 0);

// La Tienda Central ve también los productos sin stock.
export const isCentralStoreName = (name) => String(name || '').toUpperCase().includes('CENTRAL');
