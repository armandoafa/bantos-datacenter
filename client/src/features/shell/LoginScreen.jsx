import { useTranslation } from 'react-i18next';
import { ShieldCheck, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { api } from '../../api/http.js';
import { LangSwitch } from '../../shared/ui/LangSwitch';

export const LoginScreen = ({ isRegistering, loginError, loginStep, showPassword, setShowPassword, loginLoading, setLoginError, setLoginLoading, setLoginCredentials, setAvailableTenants, setSelectedTenantId, setLoginStep, setSession, selectedTenantId, availableTenants, loginCredentials, setIsRegistering }) => {
  const { t } = useTranslation();
  return (
    (
      <div className="relative min-h-dvh bg-slate-50 flex items-center justify-center p-5 md:p-8">
        <div className="absolute top-5 right-5"><LangSwitch /></div>
        <div className="w-full max-w-[440px] bg-white rounded-[48px] p-10 shadow-2xl text-center">
          <div className="w-16 h-16 bg-blue-600 rounded-[22px] flex items-center justify-center text-white mx-auto mb-8 shadow-xl shadow-blue-600/40"><ShieldCheck size={32} /></div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tighter mb-2">{t('Plataforma LMS')}</h1>
          <p className="text-blue-600 font-black text-[12px] tracking-wide mb-8">{t('para Bantos LLC')}</p>

          {!isRegistering ? (
            <div className="space-y-4">
              {loginError && (
                <div className="bg-red-50 border border-red-100 rounded-2xl px-5 py-3 text-red-600 text-xs font-bold text-left flex items-center gap-2">
                  <AlertCircle size={14} />{loginError}
                </div>
              )}

              {/* PASO 1: Credenciales */}
              {loginStep === 'credentials' && (
                <>
                  <input id="u" type="text" placeholder={t('Usuario')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
                  <div className="relative w-full">
                    <input 
                      id="p" 
                      type={showPassword ? "text" : "password"} 
                      placeholder={t('Contraseña')} 
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 pl-6 pr-14 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" 
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 transition-colors"
                      title={showPassword ? t('Ocultar contraseña') : t('Mostrar contraseña')}
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  <input id="tid" type="text" placeholder={t('Tenant ID (ej. c-romel)')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
                  <button
                    disabled={loginLoading}
                    onClick={async () => {
                      const u = document.getElementById('u').value.trim();
                      const p = document.getElementById('p').value;
                      const tid = document.getElementById('tid').value.trim();
                      if (!u || !p || !tid) { setLoginError(t('Usuario, Tenant ID y Contraseña son requeridos')); return; }
                      setLoginError('');
                      setLoginLoading(true);
                      try {
                        const res = await api.post(`/backoffice/auth`, { username: u, password: p, tenantId: tid });
                        if (res.data.success) {
                          if (res.data.user?.role === 'superadmin') {
                            // SuperAdmin: cargar lista de tenants y avanzar al selector
                            setLoginCredentials({ username: u, password: p });
                            const tenantsRes = await api.get(`/backoffice/tenant-list`);
                            setAvailableTenants(tenantsRes.data || []);
                            setSelectedTenantId(tid); // Pre-seleccionar el tenant escrito
                            setLoginStep('tenant-select');
                          } else {
                            // Usuario normal: sesión directa
                            const s = { ...res.data.user, token: res.data.token, refreshToken: res.data.refreshToken };
                            localStorage.setItem('bantos_session', JSON.stringify(s));
                            setSession(s);
                          }
                        }
                      } catch (err) {
                        setLoginError(err.response?.data?.message || t('Credenciales incorrectas o denegadas.'));
                      } finally {
                        setLoginLoading(false);
                      }
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-blue-600/30 transition-all"
                  >{loginLoading ? t('Autenticando...') : t('Acceder')}</button>
                </>
              )}


              {/* PASO 2: Selector de Tenant (solo SuperAdmin) */}
              {loginStep === 'tenant-select' && (
                <>
                  <div className="bg-blue-50 border border-blue-100 rounded-2xl px-5 py-3 text-blue-700 text-xs font-bold text-left flex items-center gap-2 mb-2">
                    <ShieldCheck size={14} /> {t('SuperAdmin — Selecciona el tenant a gestionar')}
                  </div>
                  <select
                    value={selectedTenantId}
                    onChange={e => setSelectedTenantId(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all"
                  >
                    <option value="">{t('-- Selecciona un tenant --')}</option>
                    {availableTenants.map(t => (
                      <option key={t.tenant_id} value={t.tenant_id}>
                        {t.company_name || t.tenant_id}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={!selectedTenantId || loginLoading}
                    onClick={async () => {
                      if (!selectedTenantId) return;
                      setLoginLoading(true);
                      setLoginError('');
                      try {
                        const res = await api.post(`/backoffice/auth`, {
                          username: loginCredentials.username,
                          password: loginCredentials.password,
                          tenantId: selectedTenantId
                        });
                        if (res.data.success) {
                          const s = { ...res.data.user, token: res.data.token, refreshToken: res.data.refreshToken };
                          localStorage.setItem('bantos_session', JSON.stringify(s));
                          setSession(s);
                        }
                      } catch (err) {
                        setLoginError(err.response?.data?.message || 'Error al acceder al tenant.');
                      } finally {
                        setLoginLoading(false);
                      }
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-blue-600/30 transition-all"
                  >{loginLoading ? t('Accediendo...') : t('Entrar al Tenant')}</button>
                  <button
                    onClick={() => { setLoginStep('credentials'); setLoginError(''); }}
                    className="w-full text-slate-400 font-bold text-xs py-2 hover:text-slate-600 transition-all"
                  >{t('← Volver')}</button>
                </>
              )}

              <p className="text-sm font-bold text-slate-400 mt-4">{t('¿No tienes cuenta?')} <button onClick={() => setIsRegistering(true)} className="text-blue-600">{t('Regístrate')}</button></p>
            </div>
          ) : (
            <div className="space-y-3">
              <input id="reg_u" type="text" placeholder={t('Nombre de Usuario')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
              <input id="reg_e" type="email" placeholder={t('Correo Electrónico')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
              <input id="reg_p" type="password" placeholder={t('Contraseña')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
              <input id="reg_cn" type="text" placeholder={t('Nombre de Contacto')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
              <input id="reg_co" type="text" placeholder={t('Nombre de Empresa')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
              <input id="reg_ph" type="text" placeholder={t('Teléfono')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
              <input id="reg_tid" type="text" placeholder={t('Tenant ID (ej. c-romel)')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
              <button onClick={async (e) => {
                const u = document.getElementById('reg_u').value;
                const e_mail = document.getElementById('reg_e').value;
                const p = document.getElementById('reg_p').value;
                const cn = document.getElementById('reg_cn').value;
                const co = document.getElementById('reg_co').value;
                const ph = document.getElementById('reg_ph').value;
                const tid = document.getElementById('reg_tid').value;
                if (!u || !p || !tid) return alert('Usuario, Contraseña y Tenant ID son requeridos');
                try {
                  await api.post(`/auth/register`, { username: u, email: e_mail, password: p, contactName: cn, companyName: co, phone: ph, tenantId: tid });
                  alert('Registro exitoso. Ahora puedes iniciar sesión.');
                  setIsRegistering(false);
                } catch (err) { alert('Error en el registro'); }
              }} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-black uppercase tracking-widest text-xs shadow-xl shadow-emerald-600/30 transition-all">{t('Registrar')}</button>
              <p className="text-sm font-bold text-slate-400 mt-2">{t('¿Ya tienes cuenta?')} <button onClick={() => setIsRegistering(false)} className="text-blue-600">{t('Inicia Sesión')}</button></p>
            </div>
          )}
        </div>
      </div>
    )
  );
};
