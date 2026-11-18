// Dominio: formulario de recolección de datos.
export const newCollectionId = () => `FORM-${Date.now()}`;

// Normaliza lo que llega del cliente (collectionData).
export const buildCollection = (d) => ({
  name: d.name,
  category: d.category,
  status: d.status || 'ENABLED',
  questions: d.questions,
});
