export const ProductInput = ({ label, value, type = 'text', onChange, readOnly }) => (
  <div className="space-y-1.5">
    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{label}</label>
    <input type={type} className={`w-full ${readOnly ? 'bg-slate-100/50 cursor-not-allowed text-slate-500' : 'bg-slate-50'} border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base`} value={value !== undefined && value !== null ? value : ''} onChange={onChange} readOnly={readOnly} />
  </div>
);
