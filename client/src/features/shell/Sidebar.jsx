import { useTranslation } from 'react-i18next';
import { ShieldCheck, LogOut, ChevronDown, ChevronRight, Building2 } from 'lucide-react';

export const Sidebar = ({ isMobileMenuOpen, setIsMobileMenuOpen, whitelabel, session, activeScope, data, setActiveScope, setSession, filteredNavItems, setExpandedMenus, setView, view, expandedMenus }) => {
  const { t } = useTranslation();
  return (
    <>
      {isMobileMenuOpen && <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-slate-100 flex flex-col p-8 shrink-0 transform transition-transform duration-300 md:relative md:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 mb-10">
          {whitelabel?.whitelabel_logo ? (
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shadow-sm">
              <img src={whitelabel.whitelabel_logo} alt={t('Logo')} className="w-full h-full object-contain" />
            </div>
          ) : (
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
              <ShieldCheck size={22} />
            </div>
          )}
          <div className="leading-none flex-1 truncate pr-2">
            {whitelabel?.whitelabel_name ? (
              <p className="font-black text-slate-900 text-base tracking-tight leading-tight truncate whitespace-normal break-words line-clamp-2">{whitelabel.whitelabel_name}</p>
            ) : (
              <>
                <p className="font-black text-slate-900 text-base tracking-tight leading-tight">{t('Plataforma LMS')}</p>
                <p className="text-blue-600 font-black text-[11px] tracking-wide">{t('para Bantos LLC')}</p>
              </>
            )}
          </div>
        </div>
    
        {/* Context Selector for Hierarchy */}
        {session && (session.role === 'admin' || session.scope?.role === 'MANAGER') && (
          <div className="mb-10 p-5 bg-slate-50 rounded-[28px] border border-slate-100/50">
            <div className="flex items-center gap-2 mb-3">
              <Building2 size={14} className="text-blue-600" />
              <p className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-400">{t('Contexto Operativo')}</p>
            </div>
            <select 
              className="w-full bg-white border-2 border-slate-100 rounded-2xl py-2.5 px-4 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all cursor-pointer shadow-sm"
              value={activeScope?.userId ? `user_${activeScope.userId}` : activeScope?.orgId ? `org_${activeScope.orgId}` : ''}
              onChange={(e) => {
                const val = e.target.value;
                let newScope = null;
                if (!val) newScope = session.role === 'admin' ? null : session.scope;
                else if (val.startsWith('org_')) {
                  const id = val.replace('org_', '');
                  const org = data.orgStructure.find(o => o.id == id);
                  newScope = { orgId: org.id, orgName: org.name, orgType: org.type, role: 'MANAGER' };
                } else if (val.startsWith('user_')) {
                  const id = val.replace('user_', '');
                  const user = data.users.find(u => u.id == id);
                  newScope = { userId: user.id, username: user.username, orgType: 'Agente', role: 'STAFF' };
                }
                setActiveScope(newScope);
                if (session) {
                  const updatedSession = { ...session, scope: newScope };
                  localStorage.setItem('bantos_session', JSON.stringify(updatedSession));
                  setSession(updatedSession);
                }
              }}
            >
              {session.role === 'admin' && <option value="">{t('Global / Central')}</option>}
              <optgroup label={t('Tiendas y Organizaciones')}>
                {data.orgStructure.filter(o => o.type !== 'COUNTRY' && (session.role === 'admin' || String(o.id) === String(session?.scope?.orgId || session?.org_id) || String(o.id) === String(session?.storeId || session?.store_id))).map(o => (
                  <option key={`org_${o.id}`} value={`org_${o.id}`}>
                    {o.type === 'BRANCH' ? '🏢 ' : '🛒 '} {o.name}
                  </option>
                ))}
              </optgroup>
              {data.users && (() => {
                const sOrgId = session?.scope?.orgId || session?.org_id;
                const sStoreId = session?.storeId || session?.store_id;
                const uniqueUsers = [...new Map(data.users.filter(u => u.global_role !== 'admin' && u.global_role !== 'superadmin' && (session.role === 'admin' || (u.org_id && String(u.org_id) === String(sOrgId)) || (u.store_id && String(u.store_id) === String(sStoreId)) || (u.store_id && String(u.store_id) === String(sOrgId)))).map(u => [u.id, u])).values()];
                if (uniqueUsers.length === 0) return null;
                return (
                  <optgroup label={t('Agentes / Usuarios')}>
                    {uniqueUsers.map(u => (
                      <option key={`user_${u.id}`} value={`user_${u.id}`}>
                        👤 {u.contact_name || u.username} ({u.global_role})
                      </option>
                    ))}
                  </optgroup>
                );
              })()}
            </select>
            {activeScope && (
              <div className="mt-3 flex items-center gap-2 px-1">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{t('Filtrado por:')} {activeScope.orgType}</p>
              </div>
            )}
          </div>
        )}
        <nav className="flex-1 space-y-6 overflow-y-auto">
          {filteredNavItems.map(({ section, items }) => (
            <div key={section}>
              <p className="text-[12px] font-black uppercase tracking-[0.18em] text-slate-300 px-4 mb-3">{section}</p>
              <div className="space-y-0.5">{items.map(({ id, label, icon: Icon, children }) => (
                <div key={id} className="space-y-1">
                  <button onClick={() => { if (children) { setExpandedMenus(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]); } else { setView(id); setIsMobileMenuOpen(false); } }} className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl font-bold text-base transition-all ${view === id || (children && children.some(c => c.id === view)) ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                    <div className="flex items-center gap-3"><Icon size={20} /> {label}</div>
                    {children && (expandedMenus.includes(id) ? <ChevronDown size={16} className="opacity-50" /> : <ChevronRight size={16} className="opacity-50" />)}
                  </button>
                  {children && expandedMenus.includes(id) && (<div className="ml-4 pl-4 border-l border-slate-100 space-y-1 mt-1">{children.map(child => (<button key={child.id} onClick={() => { setView(child.id); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg font-bold text-sm transition-all ${view === child.id ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-50'}`}><child.icon size={16} /> {child.label}</button>))}</div>)}
                </div>
              ))}</div>
            </div>
          ))}
          <div className="pt-4 border-t border-slate-50">
            <button onClick={() => { localStorage.removeItem('bantos_session'); window.location.reload(); }} className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 font-bold text-base hover:text-red-500 hover:bg-red-100/50 hover:text-red-600 rounded-xl transition-all group">
              <LogOut size={20} className="group-hover:translate-x-1 transition-transform" /> 
              {t('Salir')}
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
};
