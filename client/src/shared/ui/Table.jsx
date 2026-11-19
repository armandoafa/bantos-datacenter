import React from 'react';
import { t } from '../t';

export const Table = ({ cols, rows, render, renderMobile, renderDetail, isExpanded, onToggleRow }) => (
  <>
    <div className={`bg-white rounded-[32px] overflow-hidden border border-slate-100 shadow-sm ${renderMobile ? 'hidden md:block' : ''}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[15px] font-bold text-slate-800 whitespace-nowrap min-w-max">
          <thead className="bg-slate-50 border-b border-slate-100 text-[12px] font-black uppercase tracking-widest text-slate-400">
            <tr>{cols.map(c => <th key={c} className="px-8 py-6">{t(c)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0
              ? <tr><td colSpan={cols.length} className="px-8 py-16 text-center text-slate-300 font-black uppercase tracking-widest text-[12px]">{t('Sin datos — Ejecuta la Sincronización')}</td></tr>
              : rows.map((row, i) => {
                  const open = renderDetail && isExpanded && isExpanded(row);
                  return (
                    <React.Fragment key={i}>
                      <tr
                        className={`border-b border-slate-50 hover:bg-slate-50 transition-all ${renderDetail ? 'cursor-pointer' : ''} ${open ? 'bg-slate-50' : ''}`}
                        onClick={renderDetail && onToggleRow ? (e) => { if (e.target.closest('button, a')) return; onToggleRow(row); } : undefined}
                      >{render(row)}</tr>
                      {open && (
                        <tr className="border-b border-blue-100 bg-blue-50/40">
                          <td colSpan={cols.length} className="px-8 py-6 whitespace-normal">{renderDetail(row)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
            }
          </tbody>
        </table>
      </div>
    </div>
    {renderMobile && (
      <div className="md:hidden space-y-4 pb-8">
        {rows.length === 0
          ? <div className="p-5 md:p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-300 font-black uppercase tracking-widest text-[12px]">{t('Sin datos')}</div>
          : rows.map((row, i) => <div key={i}>{renderMobile(row)}</div>)
        }
      </div>
    )}
  </>
);
