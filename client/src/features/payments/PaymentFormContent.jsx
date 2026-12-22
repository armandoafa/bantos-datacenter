import { ShieldCheck, RefreshCw, CheckSquare, AlertCircle, Printer, Calendar, Lock } from 'lucide-react';
import { DynamicoreIframeContainer } from './DynamicoreIframeContainer';
import { t } from '../../shared/t';

export const PaymentFormContent = ({
  formData, setFormData, isReadOnly, contracts, clients, selectedDeal, deals,
  onOpenClientModal, iframeError, setIframeError, dynamicoreSuccess, setDynamicoreSuccess,
  iframeLoading, setIframeLoading, showSchedule, setShowSchedule, iframeId = 'dynamicore-iframe',
  isWizardMode = false, wizardFormData = null, onBeforeTransaction, tenantId = 'c-romel'
}) => {
  // Crédito: el pago recurrente también aplica a Efectivo/Transferencia (pagos manuales en cada fecha del cronograma)
  const isCardMethod = (m) => m === 'Tarjeta Crédito' || m === 'Tarjeta Débito';
  const isManualMethod = (m) => m === 'Efectivo' || m === 'Transferencia';
  const currentDeal = deals?.find(d => String(d.name) === String(selectedDeal));
  const isCreditPlan = ['INSTALMENTS', 'ABONO', 'CRÉDITO', 'CREDITO'].includes(String(currentDeal?.type || '').trim().toUpperCase());
  const canRecur = (m) => isCardMethod(m) || (isCreditPlan && isManualMethod(m));
  const manualRecurring = !!formData.is_recurring && isManualMethod(formData.method);
  return (
    <>
    <div className="space-y-6 md:col-span-5">
      <p className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] mb-4">{t('Información del Pago / Venta')}</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
              {!isWizardMode && (
                <>
                  <div className="col-span-2 space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('ID Contrato')}</label>
                    <select disabled={isReadOnly} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.contract_id || ''} onChange={e => {
                      const c = contracts?.find(x => x.contract_number === e.target.value || x.upya_id === e.target.value);
                      let matchedClientId = c?.client_id;
                      if (c && clients) {
                        const matchedClient = clients.find(cl => 
                          (c.client_id && cl.upya_id === c.client_id) || 
                          (c.client_number && cl.client_number === c.client_number) || 
                          (c.client_name && (cl.name === c.client_name || `${cl.name} ${cl.last_name || ''}`.trim() === c.client_name))
                        );
                        if (matchedClient) matchedClientId = matchedClient.upya_id || matchedClient.id;
                      }
                      setFormData({...formData, contract_id: e.target.value, client_id: matchedClientId || formData.client_id});
                    }}>
                      <option value="">{t('-- Seleccionar Contrato --')}</option>
                      {contracts?.map(c => <option key={c.upya_id || c.contract_number} value={c.contract_number || c.upya_id}>{c.contract_number || c.upya_id} - {c.client_name}</option>)}
                    </select>
                  </div>

                  <div className="col-span-2 space-y-1.5">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400">{t('Cliente Asociado')}</label>
                      {!isReadOnly && (
                        <button type="button" onClick={onOpenClientModal} className="text-[11px] font-black uppercase tracking-widest text-blue-600 hover:text-blue-800">{t('+ Crear Nuevo Cliente')}</button>
                      )}
                    </div>
                    <select 
                      disabled={isReadOnly || !!formData.contract_id} 
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none disabled:opacity-70" 
                      value={formData.client_id || ''} 
                      onChange={e => setFormData({...formData, client_id: e.target.value})}
                    >
                      <option value="">{t('Seleccionar cliente...')}</option>
                      {(clients || []).map(c => (
                        <option key={c.upya_id || c.id} value={c.upya_id || c.id}>{c.name} {c.last_name} ({c.client_number || c.id})</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="col-span-2 space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Monto ($)')}</label>
                <div className="relative">
                  <input disabled={isReadOnly} type="number" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} />
                  {!formData.contract_id && selectedDeal && !isReadOnly && !isWizardMode && (
                    <button type="button" onClick={() => {
                      const deal = deals?.find(d => String(d.name) === String(selectedDeal));
                      if (deal) setFormData({...formData, amount: deal.total_cost || 0});
                    }} className="absolute right-3 top-3 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-md font-bold">{t('Autocompletar Total')}</button>
                  )}
                </div>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Método')}</label>
                <select disabled={isReadOnly} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.method} onChange={e => {
                  const newMethod = e.target.value;
                  const keep = canRecur(newMethod);
                  setFormData({
                    ...formData,
                    method: newMethod,
                    // En crédito con efectivo/transferencia se habilita por defecto el cronograma de pagos
                    is_recurring: keep ? (isCreditPlan && isManualMethod(newMethod) ? true : formData.is_recurring) : false,
                    repayment_frequency: formData.repayment_frequency || (currentDeal?.frequency_days ? parseInt(currentDeal.frequency_days) : null)
                  });
                }}>
                  {['Transferencia', 'Tarjeta Crédito', 'Tarjeta Débito', 'Efectivo', 'Cheque', 'CLABE'].map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
 
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Estado')}</label>
                <select disabled={isReadOnly} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                  {['Pending', 'Paid', 'Failed', 'Unassigned'].map(s => <option key={s} value={s}>{s === 'Pending' ? t('Pendiente') : s === 'Paid' ? t('Pagado/Aceptado') : s === 'Failed' ? t('Fallido') : t('No Asignado')}</option>)}
                </select>
              </div>
 
              <div className="col-span-2 space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Fecha de Pago')}</label>
                <input disabled={isReadOnly} type="date" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base disabled:bg-slate-100/50 disabled:text-slate-500" value={formData.payment_date ? (formData.payment_date.includes('T') ? formData.payment_date.split('T')[0] : formData.payment_date) : ''} onChange={e => setFormData({...formData, payment_date: e.target.value})} />
              </div>
            </div>
 
            <div className="bg-blue-50/50 p-6 rounded-[32px] border border-blue-100 space-y-4">
              <label className={`flex items-center gap-3 group ${!canRecur(formData.method) || isReadOnly ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <div onClick={() => {
                  if (isReadOnly || !canRecur(formData.method)) return;
                  setFormData({...formData, is_recurring: !formData.is_recurring});
                }} className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${formData.is_recurring ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 bg-white'}`}>{!!formData.is_recurring && <CheckSquare size={14} />}</div>
                <span className="text-sm font-black text-slate-600 uppercase tracking-wider">{t('Habilitar Pago Recurrente')}</span>
              </label>
              {manualRecurring && (
                <p className="text-xs font-bold text-blue-700 bg-blue-100/60 rounded-xl px-4 py-2">
                  {t('Pagos manuales:')} {t('el cliente paga en')} {formData.method === 'Efectivo' ? t('efectivo') : t('transferencia')} {t('en cada fecha del cronograma. Si no se registra el pago, el equipo se bloqueará automáticamente.')}
                </p>
              )}
 
              {!!formData.is_recurring && (
                <div className="space-y-3 pt-2 animate-in fade-in slide-in-from-top-2">
                  {formData.repayment_frequency ? (
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-widest text-blue-400 ml-1">{t('Frecuencia de Pago Automática')}</label>
                      <div className="w-full bg-white border-2 border-blue-100 rounded-xl py-3 px-5 font-bold text-slate-800 text-base flex justify-between items-center">
                        <span>{t('Cada')} {formData.repayment_frequency} {t('días')}</span>
                        {formData.repayment_amount && <span className="text-blue-600 bg-blue-50 px-2 py-1 rounded-md text-sm">{t('Cuota:')} {formData.repayment_amount}</span>}
                      </div>
                    </div>
                  ) : (
                    <>
                      <label className="text-[11px] font-black uppercase tracking-widest text-blue-400 ml-1">{t('Días de Recurrencia (Ej. 01, 15)')}</label>
                      <input disabled={isReadOnly} type="text" className="w-full bg-white border-2 border-blue-100 rounded-xl py-3 px-5 font-bold text-slate-800 text-base" placeholder={t('Separados por coma')} value={formData.recurring_dates.join(', ')} onChange={e => setFormData({...formData, recurring_dates: e.target.value.split(',').map(s => s.trim())})} />
                    </>
                  )}
                  
                  {(formData.repayment_frequency || formData.recurring_dates.filter(d => parseInt(d) > 0 && parseInt(d) <= 31).length > 0) && (
                    <div className="mt-4">
                      <button type="button" onClick={() => setShowSchedule(!showSchedule)} className="text-[12px] font-black text-blue-600 hover:text-blue-800 uppercase tracking-widest flex items-center gap-2">
                        <Calendar size={14} /> {showSchedule ? t('Ocultar cronograma') : t('Ver cronograma de pagos')}
                      </button>
                      
                      {showSchedule && (
                        <div className="mt-3 bg-white rounded-xl border border-blue-100 p-4 max-h-[200px] overflow-y-auto relative">
                          <div className="flex justify-between items-center mb-3">
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                              {t('Próximos')} {(() => {
                                const deal = deals?.find(d => String(d.name) === String(selectedDeal));
                                return deal?.installments_count ? parseInt(deal.installments_count) : 12;
                              })()} {t('pagos proyectados')}
                            </p>
                            <button type="button" onClick={() => {
                              const printContent = document.getElementById('payment-schedule-content').innerHTML;
                              const printWindow = window.open('', '', 'height=600,width=800');
                              printWindow.document.write('<html><head><title>Cronograma de Pagos</title><style>body{font-family:sans-serif;padding:20px;} .item{display:flex;justify-content:space-between;border-bottom:1px solid #ccc;padding:10px 0;} .title{font-size:18px;font-weight:bold;margin-bottom:20px;}</style></head><body>');
                              printWindow.document.write('<div class="title">Cronograma de Pagos Proyectados</div>');
                              printWindow.document.write(printContent);
                              printWindow.document.write('</body></html>');
                              printWindow.document.close();
                              setTimeout(() => { printWindow.print(); }, 500);
                            }} className="text-slate-400 hover:text-slate-700 transition-colors" title={t('Imprimir Cronograma')}>
                              <Printer size={14} />
                            </button>
                          </div>
                          <div className="space-y-2" id="payment-schedule-content">
                            {(() => {
                              const [pyear, pmonth, pday] = (formData.payment_date || '').split('-').map(Number);
                              const now = formData.payment_date && pyear
                                ? new Date(pyear, pmonth - 1, pday, 12, 0, 0)
                                : new Date();
                              const dates = [];
                              
                              const deal = deals?.find(d => String(d.name) === String(selectedDeal));
                              const totalPayments = deal?.installments_count ? parseInt(deal.installments_count) : 12;

                              if (formData.repayment_frequency) {
                                let nextDate = new Date(now.getTime());
                                // Crédito: el pago de hoy es el enganche; la cuota #1 vence una frecuencia después
                                if (isCreditPlan) nextDate.setDate(nextDate.getDate() + formData.repayment_frequency);
                                for (let i = 0; i < totalPayments; i++) {
                                  dates.push(new Date(nextDate.getTime()));
                                  nextDate.setDate(nextDate.getDate() + formData.repayment_frequency);
                                }
                              } else {
                                const days = formData.recurring_dates.map(d => parseInt(d)).filter(d => !isNaN(d) && d > 0 && d <= 31).sort((a,b) => a - b);
                                if (!days.length) return null;
                                let currentMonth = now.getMonth();
                                let currentYear = now.getFullYear();
                                for (let i = 0; i < totalPayments; i++) {
                                  for (const day of days) {
                                    if (i === 0 && day <= now.getDate()) continue;
                                    const date = new Date(currentYear, currentMonth, day, 12, 0, 0);
                                    if (date.getMonth() !== currentMonth % 12) { date.setDate(0); }
                                    dates.push(date);
                                  }
                                  currentMonth++;
                                  if (currentMonth > 11) { currentMonth = 0; currentYear++; }
                                }
                              }

                              return dates.slice(0, totalPayments).map((d, i) => (
                                <div key={i} className="item flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
                                  <span className="text-sm font-bold text-slate-700">{t('Pago #')}{i + 1}</span>
                                  <span className="text-sm font-medium text-slate-500">
                                    {d.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                                  </span>
                                </div>
                              ));
                            })()}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6 md:col-span-7">
            <p className="text-[12px] font-black text-emerald-600 uppercase tracking-[0.2em] mb-4">{t('Datos de Cuenta / Tarjeta')}</p>
            
            <div className={(formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') ? 'relative w-full' : 'bg-slate-50 p-5 md:p-8 rounded-[40px] border border-slate-100 relative overflow-hidden'}>
              <div className={(formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') ? 'block relative' : 'absolute opacity-0 -left-[9999px] pointer-events-none'}>
                {iframeError && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-xl flex items-start text-sm border border-red-100 mb-4">
                    <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                    <span>{iframeError}</span>
                  </div>
                )}
                {isReadOnly ? (
                  <div className="flex flex-col items-center justify-center p-6 text-center bg-white rounded-2xl border border-slate-100 shadow-sm">
                    <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 text-blue-600"><Lock size={32} /></div>
                    <h3 className="text-xl font-bold text-slate-800">{t('Transacción con Tarjeta')}</h3>
                    <p className="text-slate-500 mt-2">{t('Los datos del cliente no se muestran por seguridad. El pago es gestionado por Dynamicore.')}</p>
                  </div>
                ) : dynamicoreSuccess ? (
                  <div className="flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in">
                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4 text-emerald-600"><CheckSquare size={32} /></div>
                    <h3 className="text-xl font-bold text-slate-800">{t('¡Pago Validado!')}</h3>
                    <p className="text-slate-500 mt-2">{t('La tarjeta fue procesada con éxito y se registrará al guardar.')}</p>
                  </div>
                ) : (
                  <>
                    <DynamicoreIframeContainer 
                      iframeId={iframeId}
                      amount={formData.amount} 
                      clientId={formData.client_id}
                      initialClientData={isWizardMode && wizardFormData ? {
                        first_name: wizardFormData.firstName || wizardFormData.idName,
                        last_name: wizardFormData.lastName || wizardFormData.idLastName,
                        email: wizardFormData.email || '',
                        phone: wizardFormData.phoneMain,
                        address: wizardFormData.address
                      } : clients?.find(c => String(c.client_id) === String(formData.client_id))}
                      isRecurring={formData.is_recurring} 
                      recurringDates={formData.recurring_dates} 
                      recurringFrequency={formData.repayment_frequency || "mensual"}
                      tenantId={tenantId}
                      imei={formData.serialNumber || formData.imei}
                      onSuccess={(token, externalId) => {
                        setDynamicoreSuccess(true);
                        setFormData({...formData, account_number: 'TOKEN:'+token.substring(0,6)+'...', status: 'Paid', transaction_id: externalId ? 'TX-'+externalId : formData.transaction_id});
                      }} 
                      onError={setIframeError} 
                      onLoading={setIframeLoading} 
                      onBeforeTransaction={onBeforeTransaction}
                    />
                    {iframeLoading && (
                      <div className="absolute inset-0 bg-white/50 flex items-center justify-center backdrop-blur-sm z-10 rounded-[40px]">
                        <RefreshCw className="animate-spin text-blue-600 w-8 h-8" />
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className={(formData.method !== 'Tarjeta Crédito' && formData.method !== 'Tarjeta Débito') ? 'block space-y-6' : 'hidden'}>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Titular de la Cuenta')}</label>
                  <input disabled={isReadOnly} type="text" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-emerald-500 outline-none transition-all text-base" value={formData.card_holder || ''} onChange={e => setFormData({...formData, card_holder: e.target.value})} placeholder={t('Nombre como aparece en cuenta')} />
                </div>
  
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Número de Cuenta / Referencia / CLABE')}</label>
                  <div className="relative">
                    <input disabled={isReadOnly} type="text" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-emerald-500 outline-none transition-all text-base pr-12" value={formData.account_number || ''} onChange={e => setFormData({...formData, account_number: e.target.value})} placeholder={t('Referencia de pago...')} />
                  </div>
                </div>
              </div>
            </div>

            {isReadOnly && (
              <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-4">
                <div className="p-2 bg-amber-100 rounded-lg text-red-600"><ShieldCheck size={18} /></div>
                <p className="text-[11px] font-bold text-blue-800 leading-relaxed">
                  {t('Este registro está')} <span className="font-black uppercase">{t('Protegido')}</span>{t('. Al estar en estado aceptado o pagado, no se permiten modificaciones para asegurar la integridad financiera.')}
                </p>
              </div>
            )}
          </div>
        </>
  );
};
