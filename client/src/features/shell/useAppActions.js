import { API } from '../../api/config.js';
import { api } from '../../api/http.js';

export const useAppActions = ({ session, refreshData, setSyncing, setSyncingTrustonic, setSyncingTrustonicLogs, data, modalState, setModalState }) => {
  const handleAddInventory = async (productName, imeiValue, variantValue) => {
    const sn = imeiValue || window.prompt(`Ingrese el IMEI para ${productName}:`);
    if (!sn) return;
    try {
      await api.post(`/backoffice/inventory`, { tenantId: session.tenantId, serialNumber: sn, model: productName, variant: variantValue, status: 'UNASSIGNED' });
      await refreshData();
    } catch (e) {
      throw new Error(e.response?.data?.error || e.message);
    }
  };

  const handleEditInventory = async (inventoryItem, newImeiValue, newVariantValue) => {
    if (!inventoryItem || !newImeiValue) return;
    try {
      await api.put(`/backoffice/inventory/${inventoryItem.id || inventoryItem.upya_id}`, {
        tenantId: session.tenantId,
        serialNumber: newImeiValue,
        model: inventoryItem.model,
        variant: newVariantValue,
        status: inventoryItem.status
      });
      await refreshData();
    } catch (e) {
      throw new Error(e.response?.data?.error || e.message);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await api.post(`/sync/bootstrap`, { 
        tenantId: session.tenantId
      });
      await refreshData();
      alert(`✅ ${res.data.message || 'Sincronización masiva iniciada en segundo plano.'}\n\nPuedes continuar usando el panel mientras los datos se actualizan internamente.`);
    } catch (e) { 
      console.error('Sync error:', e);
      alert('Error de sincronización: ' + (e.response?.data?.error || e.message)); 
    }
    finally { setSyncing(false); }
  };

  const handleSyncTrustonic = async () => {
    setSyncingTrustonic(true);
    try {
      const res = await api.post(`/sync/trustonic`, { 
        tenantId: session.tenantId
      });
      await refreshData();
      const count = res.data.devicesCount || res.data.count || 0;
      const src = res.data.source || 'API';
      alert(`✅ Sincronización de Trustonic completada (${src})\n• Equipos procesados: ${count}`);
    } catch (e) { 
      alert('Error en sincronización Trustonic: ' + (e.response?.data?.error || e.message)); 
    } finally { setSyncingTrustonic(false); }
  };

  const handleSyncTrustonicLogs = async () => {
    setSyncingTrustonicLogs(true);
    try {
      const res = await api.post(`/sync/trustonic-logs`, { tenantId: session.tenantId });
      if (res.data.success) {
        await refreshData();
        alert(`✅ Auditoría actualizada (${res.data.source})\n• Equipos procesados: ${res.data.count}`);
      } else {
        alert(`⚠️ Sincronización parcial\n${res.data.message}`);
      }
    } catch (e) { 
      alert('Error: ' + (e.response?.data?.error || e.message)); 
    } finally { setSyncingTrustonicLogs(false); }
  };

  const handleSavePayment = async (paymentData) => {
    try {
      let finalContractId = paymentData.contract_id;

      if (!finalContractId && paymentData.selectedProductId) {
        const product = data.products?.find(p => p.upya_id == paymentData.selectedProductId);
        const deal = data.paymentPlans?.find(d => d.upya_id == paymentData.selectedDeal);
        const contractPayload = {
          client_id: paymentData.client_id,
          product_name: product?.name || '',
          deal_name: deal?.name || '',
          total_value: deal?.total_cost || paymentData.amount || 0,
          paid_value: paymentData.amount || 0,
          status: 'Signed',
          tenantId: session.tenantId,
          userId: session.id,
          orgId: session.scope?.orgId
        };
        const cRes = await api.post(`/backoffice/contracts`, contractPayload);
        if (cRes.data && cRes.data.id) {
          finalContractId = cRes.data.id;
        }
      }

      const payload = { ...paymentData, contract_id: finalContractId, tenantId: session.tenantId, userId: session.id, orgId: session.scope?.orgId, imei: paymentData.serialNumber || paymentData.imei || null };
      let savedItem = paymentData;
      const paymentIdToUpdate = modalState.item?.upya_id || modalState.item?.id;
      
      if (paymentData._isFiniquito) {
        const settlePayload = {
          tenantId: session.tenantId, userId: session.id, orgId: session.scope?.orgId,
          amount: paymentData.amount, method: paymentData.method, notes: 'Finiquito procesado',
          imei: payload.imei
        };
        const res = await api.post(`/backoffice/contracts/${finalContractId}/settle`, settlePayload);
        savedItem = { ...paymentData, id: res.data.payment_id, status: 'COMPLETED' };
      } else {
        if (paymentIdToUpdate) {
          await api.put(`/backoffice/payments/${paymentIdToUpdate}`, payload);
        } else {
          const res = await api.post(`/backoffice/payments`, payload);
          if (res.data && res.data.id) {
            savedItem = { ...paymentData, id: res.data.id };
          }
        }
      }
      
      setModalState({ type: null, open: false, item: null });
      refreshData();
      console.log('Pago guardado exitosamente:', savedItem);
      return savedItem;
    } catch (e) {
      alert(e.response?.data?.error || 'Error al guardar el pago');
    }
  };

  const handleSaveContract = async (contractData, mode = false) => {
    try {
      const id = modalState.item?.upya_id || modalState.item?.contract_number;
      const tenantId = session.tenantId;
      let res;
      if (mode === true) { // Import
        const fd = contractData instanceof FormData ? contractData : new FormData();
        if (!(contractData instanceof FormData)) Object.entries(contractData).forEach(([k,v]) => fd.append(k,v));
        fd.append('tenantId', tenantId);
        fd.append('userId', session.id);
        if (session.scope?.orgId) fd.append('orgId', session.scope.orgId);
        res = await api.post(`/backoffice/contracts/import-and-sign`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else if (mode === 'generate') { // Generate from form
        res = await api.post(`/backoffice/contracts/generate-and-sign`, { 
          contractData, 
          signatureData: contractData.signatureData, 
          tenantId, 
          userId: session.id, 
          orgId: session.scope?.orgId 
        });
      } else {
        const payload = { ...contractData, tenantId, userId: session.id, orgId: session.scope?.orgId };
        if (id) {
          res = await api.put(`/backoffice/contracts/${id}`, payload);
        } else {
          res = await api.post(`/backoffice/contracts`, payload);
        }
      }
      setModalState({ type: null, open: false, item: null });
      await refreshData();
      return res?.data;
    } catch (e) {
      alert(e.response?.data?.error || e.message || 'Error al guardar el contrato');
    }
  };

  const handleSaveSignature = async (signatureData) => {
    try {
      const id = modalState.item?.upya_id || modalState.item?.contract_number;
      await api.post(`/backoffice/contracts/${id}/sign`, { signatureData, tenantId: session.tenantId });
      setModalState({ type: null, open: false, item: null });
      await refreshData();
      alert('✅ Contrato firmado exitosamente');
    } catch (e) {
      alert(e.response?.data?.error || 'Error al firmar el contrato');
    }
  };

  const handleSaveProduct = async (productData) => {
    try {
      const payload = { username: session.username, productData, tenantId: session.tenantId };
      if (modalState.item) await api.put(`/backoffice/products/${modalState.item.upya_id}`, payload);
      else await api.post(`/backoffice/products`, payload);
      setModalState({ type: null, open: false, item: null });
      await refreshData();
    } catch (e) { alert(e.message); }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar el producto ${product.name}?`)) return;
    try {
      await api.delete(`/backoffice/products/${product.upya_id}?tenantId=${session.tenantId}`);
      refreshData();
    } catch (e) { alert(e.response?.data?.error || e.message); }
  };

  const handleSaveTerm = async (planData) => {
    try {
      const payload = { planData, tenantId: session.tenantId };
      if (modalState.item) await api.put(`/backoffice/payment-plans/${modalState.item.upya_id}`, payload);
      else await api.post(`/backoffice/payment-plans`, payload);
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) { alert(e.message); }
  };

  const handleDeleteTerm = async (term) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar el término ${term.name}?`)) return;
    try {
      await api.delete(`/backoffice/payment-plans/${term.upya_id}?tenantId=${session.tenantId}`);
      refreshData();
    } catch (e) { alert(e.response?.data?.error || e.message); }
  };

  const handleSaveCollection = async (collectionData) => {
    try {
      const payload = { username: session.username, collectionData, tenantId: session.tenantId };
      if (modalState.item) await api.put(`/backoffice/data-collections/${modalState.item.upya_id}`, payload);
      else await api.post(`/backoffice/data-collections`, payload);
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) { alert(e.message); }
  };

  const handleSaveAction = async (formData) => {
    try {
      const payload = { ...formData, tenantId: session.tenantId };
      if (modalState.item) {
        await api.put(`/backoffice/actions/${modalState.item.upya_id}`, payload);
      } else {
        await api.post(`/backoffice/actions`, payload);
      }
      refreshData();
    } catch (e) {
      console.error('Error saving action:', e);
      alert('Error al guardar la acción');
    }
  };

  const handleSaveDevice = async (deviceData) => {
    try {
      const payload = { ...deviceData, tenantId: session.tenantId };
      if (modalState.item) {
        await api.put(`/backoffice/trustonic-devices/${modalState.item.imei1}`, payload);
      } else {
        await api.post(`/backoffice/trustonic-devices`, payload);
      }
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) {
      alert(e.response?.data?.error || 'Error al guardar el dispositivo');
    }
  };

  const handleSaveClient = async (clientData) => {
    try {
      const clientId = clientData.upya_id || clientData.id;
      if (clientId) {
        await api.put(`/backoffice/clients/${clientId}`, { ...clientData, tenantId: session.tenantId });
      } else {
        await api.post(`/backoffice/clients`, { ...clientData, tenantId: session.tenantId });
      }
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) {
      alert(e.response?.data?.error || 'Error al guardar el cliente');
    }
  };

  const handleGenerateWallet = async (clientId) => {
    try {
      const res = await api.post(`/backoffice/clients/${clientId}/wallet`, { tenantId: session.tenantId });
      if (res.data.success) {
        alert(`✅ Wallet generada exitosamente\nCLABE: ${res.data.clabe || 'Pendiente'}`);
        await refreshData();
        if (modalState.open && modalState.item?.upya_id === clientId) {
          setModalState(prev => ({ ...prev, item: { ...prev.item, clabe: res.data.clabe, wallet_account_id: res.data.dcAccountId, wallet_client_id: res.data.dcClientId } }));
        }
      }
    } catch (e) { 
      console.error('Wallet Gen Error:', e);
      alert('Error al generar wallet: ' + (e.response?.data?.error || e.message)); 
    }
  };

  const handleNewContract = () => {
    console.log('Opening modal...');
    setModalState({ type: 'contract', open: true, item: null });
  };

  const handleOpenPaymentForContract = (contract) => {
    // 1. Calcular fechas recurrentes (día del mes actual para los siguientes 3 meses)
    const today = new Date();
    const day = today.getDate().toString().padStart(2, '0');
    
    // Buscar el plan de pago asociado para calcular el enganche y pagos recurrentes
    const plan = (data.paymentPlans || []).find(p => p.name === contract.deal_name);
    let initialAmount = contract.upfront_payment || 0;
    let isRecurring = (contract.deal_name || '').toLowerCase().includes('mes');
    let repaymentFreq = null;
    let repaymentAmt = null;
    
    if (plan && plan.type === 'INSTALMENTS') {
      isRecurring = true;
      const totalValue = parseFloat(contract.total_value) || 0;
      
      const upfrontPct = parseFloat(plan.upfront_percentage) || 0;
      const calculatedInitial = upfrontPct;
      
      const interestPct = parseFloat(plan.interest_percentage) || 0;
      const remainingBalance = totalValue - calculatedInitial;
      const totalWithInterest = remainingBalance * (1 + (interestPct / 100));
      
      const iters = parseInt(plan.installments_count) || 1;
      repaymentAmt = (totalWithInterest / iters).toFixed(2);
      
      initialAmount = calculatedInitial.toFixed(2);
      repaymentFreq = plan.frequency_days;
    }
    
    const prefillPayment = {
      amount: initialAmount,
      method: (plan && plan.type === 'INSTALMENTS') ? 'Tarjeta Crédito' : 'Transferencia',
      status: 'Pending',
      contract_id: contract.contract_number || '',
      client_id: contract.client_id || '',
      payment_date: new Date().toISOString().split('T')[0],
      is_recurring: isRecurring,
      recurring_dates: isRecurring ? [day] : [],
      repayment_frequency: repaymentFreq,
      repayment_amount: repaymentAmt
    };

    setModalState({ type: 'payment', open: true, item: prefillPayment });
  };

  return { handleAddInventory, handleEditInventory, handleSync, handleSyncTrustonic, handleSyncTrustonicLogs, handleSavePayment, handleSaveContract, handleSaveSignature, handleSaveProduct, handleDeleteProduct, handleSaveTerm, handleDeleteTerm, handleSaveCollection, handleSaveAction, handleSaveDevice, handleSaveClient, handleGenerateWallet, handleNewContract, handleOpenPaymentForContract };
};
