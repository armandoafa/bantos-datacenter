// --- Componentes Compartidos ---
export const Badge = ({ status }) => {
  const s = (status || '').toUpperCase();
  const ok = ['ACTIVE', 'SIGNED', 'PAID', 'READY', 'ENABLED', 'VALIDATED', 'FIRMADO'].includes(s);
  const pending = ['PENDING', 'PENDIENTE', 'LOCKED'].includes(s);
  const rejected = ['REJECTED', 'NO APROBADO', 'CANCELLED'].includes(s);

  let label = status;
  if (s === 'LOCKED') label = 'PENDIENTE';
  
  let colorClass = 'bg-blue-100 text-blue-700';
  if (ok) colorClass = 'bg-emerald-100 text-emerald-700';
  if (pending) colorClass = 'bg-amber-100 text-amber-700';
  if (rejected) colorClass = 'bg-red-100 text-red-700';

  return (
    <span className={`px-3 py-1.5 rounded-full text-[11px] font-black uppercase tracking-widest ${colorClass}`}>
      {label}
    </span>
  );
};
