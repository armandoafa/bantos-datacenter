import { t } from '../../shared/t';
import { Badge } from '../../shared/ui/Badge';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';

export const AuditView = ({ audit }) => (
  <div className="space-y-8">
    <PageHeader title={t('Auditoría')} subtitle={`${audit.length} registros de trazabilidad operativa`} />
    <Table cols={['Fecha', 'Usuario', 'Tipo', 'ID Recurso', 'Detalle', 'Estado']} rows={audit} render={r => {
      let detailText = '—';
      let detailFull = '';
      if (r.detalle) {
        const fmt = (obj) => Object.entries(obj || {})
          .filter(([, v]) => v !== null && v !== undefined && v !== '')
          .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
        try {
          const d = typeof r.detalle === 'string' ? JSON.parse(r.detalle) : r.detalle;
          if (typeof d === 'string') detailText = d;
          else if (d && d.summary) {
            detailText = d.summary;
            const extra = fmt(d.fields);
            detailFull = [d.summary, extra, d.ip ? `IP: ${d.ip}` : ''].filter(Boolean).join('\n');
          }
          else if (d && d.errorName) detailText = `${d.resultCode || ''} - ${d.errorName}`;
          else if (d && d.count !== undefined) detailText = `Count: ${d.count}`;
          else if (d && typeof d === 'object') detailText = fmt(d) || '—';
        } catch(e) {
          detailText = String(r.detalle);
        }
      }
      if (!detailFull) detailFull = detailText;
      return (
        <>
          <td className="px-8 py-5 text-slate-400 text-sm">{r.fecha_registro ? new Date(r.fecha_registro).toLocaleString('es-MX') : '—'}</td>
          <td className="px-8 py-5 font-bold">{r.cliente || t('Sistema')}</td>
          <td className="px-8 py-5 font-black text-[12px] uppercase tracking-wider text-blue-600">{r.tipo || t('SYNC')}</td>
          <td className="px-8 py-5 font-mono text-slate-400 text-sm">{r.ref_contrato}</td>
          <td className="px-8 py-5 text-sm text-slate-500 max-w-xs truncate" title={detailFull}>{detailText}</td>
          <td className="px-8 py-5"><Badge status={r.estado} /></td>
        </>
      );
    }} />
  </div>
);
