// Difusión SSE: mantiene las conexiones abiertas de Insight y les envía eventos.
export const createInsightHub = () => {
  const clients = new Set();
  return {
    add: (res) => clients.add(res),
    remove: (res) => clients.delete(res),
    size: () => clients.size,
    notify(data) {
      for (const c of clients) {
        try { c.write(`data: ${JSON.stringify(data)}\n\n`); }
        catch (e) { console.error('Error writing to SSE client:', e.message); }
      }
    }
  };
};
