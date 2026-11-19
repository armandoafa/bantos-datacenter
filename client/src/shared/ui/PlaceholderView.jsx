import { Zap } from 'lucide-react';
import { t } from '../t';
import { PageHeader } from './PageHeader';

export const PlaceholderView = ({ title, subtitle }) => (
  <div className="space-y-8">
    <PageHeader title={title} subtitle={subtitle} />
    <div className="bg-white p-20 rounded-[40px] border border-slate-100 shadow-sm text-center">
      <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-6"><Zap size={32} className="text-slate-200" /></div>
      <p className="text-slate-300 font-black uppercase tracking-widest text-base">{t('Módulo en preparación')}</p>
    </div>
  </div>
);
