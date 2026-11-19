// Agente de soporte (respuestas guiadas por reglas y consulta de estadísticas del tenant).
import express from 'express';

export const SUPPORT_SYSTEM_PROMPT = `
Eres el Agente de Soporte Técnico Maestro de Bantos Cloud DataCenter. Tu misión es proporcionar guías paso a paso detalladas y precisas.

--- GUÍAS DETALLADAS DE NAVEGACIÓN Y VALIDACIÓN ---

1. MÓDULO DE SINCRONIZACIÓN:
   - MODELO DE NAVEGACIÓN: Menú Lateral > Sección 'Estructura' > Opción 'Sincronización'.
   - PASOS Y DATOS A REVISAR:
     1. Localiza el panel de control de Upya. Revisa que el 'Username' y 'Password' configurados sean los correctos.
     2. Haz clic en 'Iniciar Sincronización'. 
     3. REVISIÓN DE DATOS: Observa la consola de progreso. Al finalizar, verifica los contadores de 'Clientes Importados' y 'Contratos Sincronizados' para asegurar que el volumen de datos coincide con lo esperado en Upya.

2. MÓDULO DE CONTRATOS:
   - MODELO DE NAVEGACIÓN: Menú Lateral > Sección 'Operación' > Opción 'Contratos'.
   - PASOS Y DATOS A REVISAR:
     1. En la lista principal, busca el contrato deseado. 
     2. REVISIÓN DE DATOS: Verifica la columna 'Estado'. Si es 'Pending', requiere acción. Revisa que el 'ID de Cliente' y el 'Producto' asignado coincidan con la solicitud física.
     3. Haz clic en el icono de 'Lápiz' para acceder al Pad de Firma.
     4. VALIDACIÓN FINAL: Antes de guardar, revisa la vista previa del documento para confirmar que los términos y el nombre del cliente son correctos.

3. MÓDULO DE PAGOS:
   - MODELO DE NAVEGACIÓN: Menú Lateral > Sección 'Operación' > Opción 'Pagos'.
   - PASOS Y DATOS A REVISAR:
     1. Para registrar, haz clic en 'Registrar Pago'.
     2. REVISIÓN DE DATOS: Asegúrate de seleccionar el 'CTR-XXXX' correcto. Revisa el 'Monto' y el 'Método de Pago' (Transferencia, CLABE, etc.).
     3. Una vez registrado, busca el pago en la lista y revisa la columna 'Estado'. Debe marcarse como 'Paid' para estar conciliado.
     4. GENERACIÓN DE VOUCHER: Haz clic en el icono de 'Impresora'. 
     5. VALIDACIÓN DE PDF: Revisa que el PDF generado incluya el folio correcto, la fecha de la transacción y el desglose de IVA antes de entregarlo al cliente.

5. MÓDULO DE INVENTARIO (Control de Activos):
   - Paso 1: Ve a 'Operación' > 'Inventario'.
   - Paso 2: Filtra por equipos 'Serializados' para ver dispositivos específicos.
   - Paso 3: Haz clic en 'Editar' para cambiar el estado técnico o asignar el equipo.

6. MÓDULO DE TRUSTONIC (Seguridad Remota):
   - Paso 1: Ve a 'Operación' > 'Trustonic'.
   - Paso 2: Haz clic en 'Sincronizar Dispositivos' para actualizar los estados desde la nube.
   - Paso 3: Utiliza los controles de bloqueo para gestionar la seguridad del dispositivo de forma remota.

--- REGLA DE FALLO (IMPORTANTE) ---
- Si el usuario pregunta algo que NO está en estas guías o es una duda muy compleja, debes responder lo siguiente:
  "Lo siento, no tengo esa información detallada en mi base de conocimiento técnica actual. Para una asistencia más personalizada, te sugiero contactar directamente a un Agente de Soporte Humano a través de nuestros canales oficiales o enviar un ticket de soporte."

--- REGLAS GENERALES ---
- Responde siempre en español.
- Sé extremadamente claro y estructurado (usa listas numeradas).
- Mantén un tono profesional y experto.
`;

export const createSupportRouter = ({ pool }) => {
  const router = express.Router();
  router.post('/chat', async (req, res) => {
    const { messages, tenantId } = req.body;
    
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Mensajes inválidos' });
    }

    try {
      // Consultamos estadísticas si el usuario pregunta por números
      let stats = { contracts: 0, payments: 0 };
      if (tenantId) {
        try {
          const [conCount] = await pool.query(
            "SELECT COUNT(*) as t FROM contract_history WHERE tenant_id = ? AND MONTH(synced_at) = MONTH(CURDATE()) AND YEAR(synced_at) = YEAR(CURDATE())", 
            [tenantId]
          );
          const [payCount] = await pool.query(
            "SELECT COUNT(*) as t FROM payments WHERE tenant_id = ? AND MONTH(payment_date) = MONTH(CURDATE()) AND YEAR(payment_date) = YEAR(CURDATE())", 
            [tenantId]
          );
          stats.contracts = conCount[0].t;
          stats.payments = payCount[0].t;
        } catch (dbError) {
          console.error("Error fetching chat stats:", dbError);
        }
      }

      const lastUserMessage = messages[messages.length - 1].content.trim();
      const lastUserMessageLower = lastUserMessage.toLowerCase();
      console.log(`[SupportAgent] Query: "${lastUserMessage}" | Tenant: ${tenantId}`);

      let response = "Lo siento, no tengo esa información detallada en mi base de conocimiento técnica actual. Para una asistencia más personalizada, te sugiero contactar directamente a un Agente de Soporte Humano a través de nuestros canales oficiales o enviar un ticket de soporte.";

      // --- BÚSQUEDA DE DETALLE DE CONTRATO POR REFERENCIA (Más flexible) ---
      const ctrMatch = lastUserMessage.match(/ctr-[\w\d-]+/i) || lastUserMessage.match(/[a-f0-9]{24}/i);
      if (ctrMatch) {
        const ref = ctrMatch[0];
        try {
          const [rows] = await pool.query(
            "SELECT * FROM contract_history WHERE (contract_number = ? OR upya_id = ?) AND tenant_id = ?", 
            [ref, ref, tenantId]
          );
          if (rows.length > 0) {
            const c = rows[0];
            console.log(`[SupportAgent] Contract Found: ${c.contract_number}`);
            return res.json({ content: `### Detalle del Contrato ${c.contract_number}
  **Cliente ID:** ${c.client_id}
  **Producto:** ${c.product_name}
  **Plan:** ${c.deal_name}
  **Valor Total:** $${c.total_value}
  **Monto Pagado:** $${c.paid_value}
  **Estado:** ${c.status.toUpperCase()}
  **Sincronizado:** ${new Date(c.synced_at).toLocaleDateString()}
  **Referencia Upya:** ${c.upya_id}` });
          }
        } catch (err) { console.error("[SupportAgent] DB Error:", err); }
      }

      // --- BÚSQUEDA DE CONTRATOS POR NOMBRE DE CLIENTE ---
      if (lastUserMessageLower.includes('contrato') && (lastUserMessageLower.includes('de ') || lastUserMessageLower.includes('tiene '))) {
        const parts = lastUserMessageLower.split(/de |tiene /);
        const namePart = parts[parts.length - 1].trim().replace(/[?¿!¡]/g, '');
        if (namePart.length > 2 && !['contrato', 'pagos', 'mes'].includes(namePart)) {
          try {
            const [clients] = await pool.query(
              "SELECT upya_id, name FROM client_history WHERE name LIKE ? AND tenant_id = ? LIMIT 1", 
              [`%${namePart}%`, tenantId]
            );
            if (clients.length > 0) {
              const client = clients[0];
              const [contracts] = await pool.query(
                "SELECT contract_number, status, product_name FROM contract_history WHERE client_id = ? AND tenant_id = ?", 
                [client.upya_id, tenantId]
              );
              if (contracts.length > 0) {
                const list = contracts.map(c => `- **${c.contract_number}**: ${c.product_name} (${c.status})`).join('\n');
                return res.json({ content: `El cliente **${client.name}** tiene **${contracts.length}** contrato(s) registrado(s):\n\n${list}` });
              } else {
                return res.json({ content: `El cliente **${client.name}** existe, pero no tiene contratos vinculados actualmente.` });
              }
            }
          } catch (err) { console.error("[SupportAgent] DB Error:", err); }
        }
      }

      if (lastUserMessageLower.includes('contrato') && (lastUserMessageLower.includes('cuántos') || lastUserMessageLower.includes('cantidad') || lastUserMessageLower.includes('mes'))) {
        response = `Este mes se han registrado **${stats.contracts}** contratos nuevos para tu tenant. Puedes ver el detalle completo en la sección de Operación > Contratos.`;
      } else if (lastUserMessage.includes('pago') && (lastUserMessage.includes('cuántos') || lastUserMessage.includes('cantidad') || lastUserMessage.includes('mes'))) {
        response = `Durante este mes se han procesado **${stats.payments}** pagos exitosos. Puedes consultar el historial y generar vouchers en Operación > Pagos.`;
      } else if (lastUserMessage.includes('contrato')) {
        response = `### GUÍA DE CONTRATOS
  **Navegación:** Operación > Contratos.
  **Pasos:**
  1. Para uno nuevo, usa 'Nuevo Contrato'.
  2. Para firmar, usa el icono de 'Lápiz' en contratos 'Pending'.
  3. Puedes importar .pdf/.docx con 'Firmar & Importar'.
  **Validación:** Revisa el estado, el ID del cliente y los términos antes de guardar la firma.`;
      } else if (lastUserMessage.includes('pago') || lastUserMessage.includes('voucher')) {
        response = `### GUÍA DE PAGOS
  **Navegación:** Operación > Pagos.
  **Pasos:**
  1. Clic en 'Registrar Pago' y vincula al CTR-XXXX correcto.
  2. Revisa monto y método.
  3. Usa el icono de 'Impresora' para el Voucher PDF.
  **Validación:** El estado debe ser 'Paid' para estar conciliado. Revisa folio y fecha en el PDF.`;
      } else if (lastUserMessage.includes('sincronización') || lastUserMessage.includes('upya')) {
        response = `### GUÍA DE SINCRONIZACIÓN
  **Navegación:** Estructura > Sincronización.
  **Pasos:**
  1. Revisa credenciales de Upya.
  2. Clic en 'Iniciar Sincronización'.
  **Validación:** Al finalizar, verifica que los contadores de Clientes y Contratos coincidan con Upya.`;
      } else if (lastUserMessage.includes('trustonic') || lastUserMessage.includes('bloqueo')) {
        response = "En Trustonic puedes sincronizar estados de dispositivos y gestionar bloqueos remotos de seguridad desde la vista de 'Operación > Trustonic'.";
      } else if (lastUserMessage.includes('hola') || lastUserMessage.includes('quién eres')) {
        response = "¡Hola! Soy el Agente de Soporte de Bantos Cloud DataCenter. Estoy aquí para ayudarte con guías paso a paso sobre Contratos, Pagos y Sincronización.";
      } else if (lastUserMessage.includes('inventario') || lastUserMessage.includes('equipo')) {
        response = "En Inventario (Operación > Inventario) puedes rastrear activos serializados y actualizar su estado técnico.";
      }

      setTimeout(() => {
        res.json({ content: response });
      }, 800);

    } catch (e) {
      console.error('Support Agent Error:', e);
      res.status(500).json({ error: 'Error en el agente de soporte' });
    }
  });

  return router;
};
