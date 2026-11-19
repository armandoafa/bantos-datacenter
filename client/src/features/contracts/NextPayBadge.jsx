import { t } from '../../shared/t';

export const NextPayBadge = ({ c }) => {
  const st = c.next_payment_status;
  if (st === 'paid') return <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-black uppercase tracking-widest">{t('Liquidado')}</span>;
  if (!c.next_payment_date) return <span className="text-slate-300 font-bold">—</span>;
  const date = new Date(c.next_payment_date + 'T00:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  const styles = {
    ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    due_soon: 'bg-amber-50 text-amber-700 border-amber-200',
    overdue: 'bg-red-50 text-red-700 border-red-200',
  };
  const note = st === 'overdue' ? `Vencido ${c.days_overdue} d` : st === 'due_soon' ? 'Por vencer' : 'Al día';
  return (
    <div className="space-y-1">
      <p className="text-[12px] font-black text-slate-800">{date}</p>
      <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-widest ${styles[st] || styles.ok}`}>{note}</span>
    </div>
  );
};
