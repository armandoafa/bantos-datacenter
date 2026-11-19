import { useTranslation } from 'react-i18next';
import { ShieldCheck, Menu } from 'lucide-react';
import { LangSwitch } from '../../shared/ui/LangSwitch';

export const TopBar = ({ setIsMobileMenuOpen, session }) => {
  const { t } = useTranslation();
  return (
    <header className="flex justify-between md:justify-end items-center px-6 md:px-12 py-4 shrink-0 bg-white border-b border-slate-100 z-10 w-full">
      <button className="md:hidden p-2 -ml-2 text-slate-600 rounded-lg hover:bg-slate-100" onClick={() => setIsMobileMenuOpen(true)}>
        <Menu size={24} />
      </button>
      <div className="flex items-center gap-4">
      <LangSwitch />
      <div className="bg-blue-50 px-6 py-3 rounded-2xl border border-blue-100 flex items-center gap-3">
        <ShieldCheck size={20} className="text-blue-600" />
        <div>
          <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest leading-none mb-1">{t('Usuario Activo')}</p>
          <p className="text-xs font-black text-slate-800 leading-tight">{session?.contact_name || session?.username || session?.email || '—'}</p>
          <p className="text-xs font-black text-blue-700 leading-tight">{t('Tenant:')} {session?.tenantId || session?.tenant_id || '—'}</p>
        </div>
      </div>
      </div>
    </header>
  );
};
