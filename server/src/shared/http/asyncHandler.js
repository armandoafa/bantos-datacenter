// Capa interfaces/http compartida: manejo uniforme de errores para los módulos nuevos.
class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

// Envuelve un handler async: cualquier excepción se responde como { error } con su status (500 por defecto).
const asyncHandler = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) { res.status(e.status || 500).json({ error: e.message }); }
};

export { AppError, asyncHandler };
