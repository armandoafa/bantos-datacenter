import { useState, useEffect } from 'react';
import { RefreshCw, X, CheckSquare, AlertCircle, Lock } from 'lucide-react';
import axios from 'axios';
import { API } from '../../api/config';
import { DynamicoreIframeContainer } from '../payments/DynamicoreIframeContainer';
import { t } from '../../shared/t';

export const SettlementModal = ({ isOpen, onClose, contract, session, onSettled }) => {
  const [quote, setQuote] = useState(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [method, setMethod] = useState('Transferencia SPEI');
  const [notes, setNotes] = useState('');
  const [iframeLoading, setIframeLoading] = useState(false);
  const [iframeError, setIframeError] = useState(null);
  const [dynamicoreSuccess, setDynamicoreSuccess] = useState(false);

  useEffect(() => {
    if (isOpen && contract) {
      setDynamicoreSuccess(false);
      setIframeError(null);
      setIframeLoading(false);
      setMethod('Transferencia SPEI');
      fetchQuote();
    } else {
      setQuote(null);
      setDiscountAmount(0);
      setNotes('');
      setDynamicoreSuccess(false);
      setIframeError(null);
      setIframeLoading(false);
    }
  }, [isOpen, contract]);

  const fetchQuote = async () => {
    setLoadingQuote(true);
    try {
      const res = await axios.get(`${API}/backoffice/contracts/${contract.upya_id || contract.contract_number}/settlement-quote?tenantId=${session?.tenantId}`);
      setQuote(res.data);
    } catch (e) {
      alert('Error al cotizar el finiquito: ' + (e.response?.data?.error || e.message));
      onClose();
    } finally {
      setLoadingQuote(false);
    }
  };

  if (!isOpen || !contract) return null;

  const remaining = quote ? quote.remaining_balance : 0;
  const finalAmount = Math.max(0, remaining - parseFloat(discountAmount || 0));

  const handleSettle = async (e, token = null) => {
    if (e) e.preventDefault();
    if (finalAmount <= 0 && remaining > 0 && !confirm('El monto a pagar es $0. ¿Seguro que deseas condonar/finiquitar el 100% restante?')) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await axios.post(`${API}/backoffice/contracts/${contract.upya_id || contract.contract_number}/settle`, {
        tenantId: session?.tenantId,
        userId: session?.id,
        orgId: session?.scope?.orgId,
        amount: finalAmount,
        discount_amount: parseFloat(discountAmount || 0),
        method,
        notes: token ? `Pago procesado con tarjeta (Token: ${token.substring(0,6)}...) \n${notes}` : notes
      });
      alert(res.data.message || 'Finiquito procesado exitosamente.');
      if (onSettled) onSettled();
      onClose();
    } catch (err) {
      alert('Error al finiquitar el crédito: ' + (err.response?.data?.error || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-6">
        <div className="flex justify-between items-center border-b pb-4">
          <div>
            <h3 className="text-lg font-black text-slate-900">{t('Finiquitar Crédito Anticipadamente')}</h3>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">{t('Contrato:')} {contract.contract_number || contract.upya_id}</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"><X size={20} /></button>
        </div>

        {loadingQuote ? (
          <div className="py-12 text-center text-slate-500 font-bold">{t('Calculando desglose del finiquito...')}</div>
        ) : quote ? (
          <form onSubmit={handleSettle} className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-100 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">{t('Cliente:')}</span>
                <span className="font-bold text-slate-800">{quote.client_name || 'N/A'} ({quote.client_number || '—'})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">{t('Monto Total Financiado:')}</span>
                <span className="font-bold text-slate-800">${Number(quote.total_value).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">{t('Abonado hasta el momento:')}</span>
                <span className="font-bold text-emerald-600">${Number(quote.paid_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-black">
                <span className="text-slate-700">{t('Saldo Restante Insoluto:')}</span>
                <span className="text-amber-600 text-base">${Number(quote.remaining_balance).toLocaleString()}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-1">{t('Descuento por Pronto Pago / Ajuste ($)')}</label>
              <input 
                type="number" 
                step="0.01"
                min="0"
                max={quote.remaining_balance}
                value={discountAmount} 
                onChange={e => setDiscountAmount(e.target.value)}
                className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800 focus:ring-2 focus:ring-amber-500"
                placeholder="0.00"
              />
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-xs font-black text-amber-800 uppercase tracking-widest block mb-1">{t('Monto Neto a Pagar para Finiquitar')}</span>
              <span className="text-2xl font-black text-amber-900">${finalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-1">{t('Método de Pago')}</label>
              <select 
                value={method} 
                onChange={e => setMethod(e.target.value)} 
                className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800"
              >
                <option value="Transferencia SPEI">{t('Transferencia SPEI')}</option>
                <option value="Efectivo / Ventanilla">{t('Efectivo / Ventanilla')}</option>
                <option value="Tarjeta de Débito/Crédito">{t('Tarjeta de Débito/Crédito')}</option>
                <option value="Condonación Total">{t('Condonación Total')}</option>
              </select>
            </div>

            {method === 'Tarjeta de Débito/Crédito' && (
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-100 flex flex-col space-y-4 relative">
                {iframeError && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-xl flex items-start text-sm border border-red-100">
                    <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                    <span>{iframeError}</span>
                  </div>
                )}
                {dynamicoreSuccess ? (
                  <div className="flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in">
                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4 text-emerald-600"><CheckSquare size={32} /></div>
                    <h3 className="text-xl font-bold text-slate-800">{t('¡Pago Validado!')}</h3>
                    <p className="text-slate-500 mt-2">{t('La tarjeta fue procesada con éxito y el finiquito se ha registrado.')}</p>
                  </div>
                ) : (
                  <>
                    <DynamicoreIframeContainer 
                      iframeId="dynamicore-action-iframe"
                      amount={finalAmount} 
                      clientId={quote?.client_id || contract?.client_id}
                      initialClientData={{
                        name: quote?.client_name || contract?.client_name,
                        client_id: quote?.client_id || contract?.client_id
                      }}
                      isRecurring={false}
                      recurringDates={[]} 
                      recurringFrequency="mensual"
                      isSettlement={true}
                      discountAmount={parseFloat(discountAmount || 0)}
                      tenantId={session?.tenantId}
                      onSuccess={(token) => {
                        setDynamicoreSuccess(true);
                        setTimeout(() => {
                          if (onSettled) onSettled();
                          onClose();
                        }, 2000);
                      }} 
                      onError={setIframeError} 
                      onLoading={setIframeLoading} 
                    />
                    {iframeLoading && (
                      <div className="absolute inset-0 bg-white/50 flex items-center justify-center backdrop-blur-sm z-10 rounded-xl">
                        <RefreshCw className="animate-spin text-blue-600 w-8 h-8" />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-1">{t('Notas / Justificación del Finiquito')}</label>
              <textarea 
                rows="2" 
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
                className="w-full px-3 py-2 border rounded-xl text-xs text-slate-800" 
                placeholder={t('Ej. Cliente liquida por pronto pago con bonificación acordada...')}
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 text-xs uppercase tracking-wider">{t('Cancelar')}</button>
              
              {method === 'Tarjeta de Débito/Crédito' && !dynamicoreSuccess ? (
                <button 
                  type="button"
                  disabled={iframeLoading || finalAmount <= 0}
                  onClick={() => {
                    setIframeError(null);
                    setIframeLoading(true);
                    const iframe = document.getElementById('dynamicore-action-iframe');
                    if (window.DynamicoreHelper && typeof window.DynamicoreHelper.submit === 'function') {
                      window.DynamicoreHelper.submit();
                    } else if (iframe && iframe.contentWindow) {
                      iframe.contentWindow.postMessage({ type: 'SUBMIT_FORM', action: 'tokenize' }, '*');
                    } else {
                      setTimeout(() => { setIframeError('No se pudo conectar con el formulario de pagos.'); setIframeLoading(false); }, 1000);
                    }
                  }} 
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 flex items-center gap-2"
                >
                  {iframeLoading ? <RefreshCw className="animate-spin" size={16} /> : <Lock size={16} />}
                  {t('Procesar Tarjeta Segura')}
                </button>
              ) : method === 'Tarjeta de Débito/Crédito' && !dynamicoreSuccess ? (
                <button 
                  type="button"
                  disabled={finalAmount <= 0}
                  onClick={() => handleSettle(null, 'test_tok_bypass_' + Math.random().toString(36).substring(7))} 
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg shadow-blue-600/30 flex items-center gap-2"
                >
                  <Lock size={14} />
                  {t('Procesar Tarjeta')}
                </button>
              ) : (
                <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-600/30">
                  {submitting ? t('Procesando...') : t('Confirmar Finiquito')}
                </button>
              )}
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
};
