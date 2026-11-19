export const PageHeader = ({ title, subtitle, action }) => (
  <div className="flex justify-between items-end mb-10">
    <div>
      <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{title}</h2>
      {subtitle && <p className="text-slate-400 font-medium mt-1">{subtitle}</p>}
    </div>
    {action}
  </div>
);
