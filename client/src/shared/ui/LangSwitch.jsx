import { useTranslation } from 'react-i18next';
import i18n, { setLanguage } from '../../i18n';
import { t } from '../t';

// --- VISTAS ---
export const LangSwitch = ({ className = '' }) => {
  const { i18n: i18nInst } = useTranslation();
  const cur = i18nInst.language === 'en' ? 'en' : 'es';
  return (
    <div id="lang-switch" role="group" aria-label={t('Language')} className={`inline-flex items-center bg-slate-100 rounded-full p-1 text-[11px] font-black tracking-widest ${className}`}>
      {['es', 'en'].map(l => (
        <button key={l} id={`lang-${l}`} type="button" aria-pressed={cur === l} onClick={() => setLanguage(l)}
          className={`px-3 py-1.5 rounded-full transition-all ${cur === l ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-700'}`}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
};
