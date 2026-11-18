// Dominio: una plantilla de mensaje. Normaliza los datos que vienen del cliente.
export const buildTemplate = (i) => ({
  module: i.module,
  messageType: i.message_type,
  messageText: i.message_text,
  logoBase64: i.logo_base64 || null,
});

// El filtro "Todos" equivale a no filtrar por módulo.
export const moduleFilter = (m) => (m && m !== 'Todos' ? m : null);
