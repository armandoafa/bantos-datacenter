// Reglas puras de operación.
export const newTicketId = (rnd = Math.random) => `TKT-${Math.floor(1000 + rnd() * 9000)}`;
