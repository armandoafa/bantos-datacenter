import { useState, useEffect } from 'react';
import { CreditCard, X, Printer } from 'lucide-react';
import { motion } from 'framer-motion';
import { API } from '../../api/config';
import { PaymentFormContent } from './PaymentFormContent';
import { ACCEPTED_STATUSES, FINAL_STATUSES, normalizeMethod } from './paymentStatus';
import { t } from '../../shared/t';
import { api } from '../../api/http.js';

export const PaymentModal = ({ isOpen, onClose, payment, onSave, clients, contracts, session, products, inventory, deals, onOpenClientModal, onSaveContract, globalSettings }) => {
  const [formData, setFormData] = useState({
    amount: 0, method: 'Transferencia', status: 'Pending', contract_id: '', client_id: '',
    payment_date: new Date().toISOString().split('T')[0],
    account_number: '', card_holder: '', is_recurring: false, recurring_dates: [],
    repayment_frequency: null, repayment_amount: null
  });
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [selectedDeal, setSelectedDeal] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(false);
  const [iframeError, setIframeError] = useState(null);
  const [dynamicoreSuccess, setDynamicoreSuccess] = useState(false);

  useEffect(() => {
    setShowSchedule(false);
    setDynamicoreSuccess(false);
    setIframeError(null);
    setIframeLoading(false);
    if (payment) {
      if (payment._isFiniquito) {
        setFormData({
          amount: 0, method: 'Transferencia', status: 'Pending', contract_id: payment.contract_id || '', client_id: payment.client_id || '',
          payment_date: new Date().toISOString().split('T')[0],
          account_number: '', card_holder: '', is_recurring: false, recurring_dates: [],
          repayment_frequency: null, repayment_amount: null,
          _isFiniquito: true
        });
        const fetchQuote = async () => {
          try {
            const res = await api.get(`/backoffice/contracts/${payment.contract_id}/settlement-quote?tenantId=${session?.tenantId}`);
            setFormData(prev => ({ ...prev, amount: res.data.remaining_balance || 0 }));
          } catch (e) {
            console.error('Error fetching quote for finiquito', e);
          }
        };
        fetchQuote();
      } else {
        const mappedMethod = normalizeMethod(payment.method || payment.payment_method);
        setFormData({
          ...payment,
          method: mappedMethod,
          is_recurring: !!payment.is_recurring,
          payment_date: payment.payment_date ? new Date(payment.payment_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          recurring_dates: payment.recurring_dates ? (typeof payment.recurring_dates === 'string' ? JSON.parse(payment.recurring_dates) : payment.recurring_dates) : [],
          repayment_frequency: payment.repayment_frequency ?? null,
          repayment_amount: payment.repayment_amount ?? null
        });
      }
    } else {
      setFormData({
        amount: 0, method: 'Transferencia', status: 'Pending', contract_id: '', client_id: '',
        payment_date: new Date().toISOString().split('T')[0],
        account_number: '', card_holder: '', is_recurring: false, recurring_dates: [],
        repayment_frequency: null, repayment_amount: null
      });
    }
  }, [payment, session, isOpen]);

  useEffect(() => {
    if (formData.contract_id && contracts && !payment) {
      const contract = contracts.find(c => c.contract_number === formData.contract_id || c.upya_id === formData.contract_id);
      if (contract && contract.repayment_frequency) {
        setFormData(prev => ({
          ...prev,
          is_recurring: true,
          repayment_frequency: contract.repayment_frequency,
          repayment_amount: contract.repayment_amount || prev.amount
        }));
      }
    }
  }, [formData.contract_id, contracts, payment]);

  if (!isOpen) return null;

  const originalStatusUpper = (payment?.status || '').toUpperCase();
  const isCardPayment = payment && (payment.method === 'Tarjeta Crédito' || payment.method === 'Tarjeta Débito' || String(payment.method).includes('Tarjeta'));
  const isReadOnly = (payment && !payment._isFiniquito) ? (FINAL_STATUSES.includes(originalStatusUpper) || isCardPayment) : false;
  const statusUpper = (formData.status || '').toUpperCase();
  const isAccepted = ACCEPTED_STATUSES.includes(statusUpper);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full h-full md:h-auto md:max-w-[1100px] rounded-none md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[100dvh] md:max-h-[95vh]">
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20"><CreditCard size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tighter">{payment && !payment._isFiniquito ? (isReadOnly ? t('Detalle de Pago') : t('Editar Pago')) : (payment?._isFiniquito ? t('Finiquitar Crédito Anticipadamente') : t('Nuevo Registro de Pago'))}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">{t('Gestión de Cobranza & Conciliación')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {payment?.id && (
              <button 
                onClick={() => window.open(`/datacenter-api/backoffice/payments/${payment.id}/pdf?tenantId=${session?.tenantId}`, '_blank')}
                className="p-3 bg-white rounded-2xl text-blue-600 hover:text-blue-800 hover:shadow-md transition-all border border-blue-100 flex items-center gap-2 font-black text-[12px] uppercase tracking-widest"
              >
                <Printer size={20} /> {t('Voucher')}
              </button>
            )}
            <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><X size={20} /></button>
          </div>
        </div>

        <div className="p-5 md:p-8 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-10">
          <PaymentFormContent
            formData={formData} setFormData={setFormData} isReadOnly={isReadOnly} contracts={contracts}
            clients={clients} selectedDeal={selectedDeal} deals={deals} onOpenClientModal={onOpenClientModal}
            iframeError={iframeError} setIframeError={setIframeError} dynamicoreSuccess={dynamicoreSuccess}
            setDynamicoreSuccess={setDynamicoreSuccess} iframeLoading={iframeLoading} setIframeLoading={setIframeLoading}
            showSchedule={showSchedule} setShowSchedule={setShowSchedule} iframeId="dynamicore-modal-iframe"
            tenantId={session?.tenantId}
          />
        </div>

        <div className="p-5 md:p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
          <button onClick={onClose} className="px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] text-slate-400 hover:text-slate-600 transition-all">{t('Cerrar')}</button>
          <div className="flex-1" />
          {!isReadOnly && (
            <button 
              disabled={(formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') && !dynamicoreSuccess}
              onClick={() => onSave({...formData, selectedProductId, serialNumber, selectedDeal})} 
              className={`px-14 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-xl transition-all ${((formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') && !dynamicoreSuccess) ? 'bg-slate-200 text-slate-400 shadow-none cursor-not-allowed' : 'bg-blue-600 text-white shadow-blue-600/30 hover:scale-[1.02] active:scale-95'}`}
            >
              {payment && !payment._isFiniquito ? t('Actualizar Pago') : (payment?._isFiniquito ? t('Registrar Finiquito') : t('Registrar Solicitud'))}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};
