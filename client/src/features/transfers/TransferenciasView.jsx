import { useState, useEffect, useCallback } from 'react';
import { Plus, X, ArrowRightLeft, RotateCcw } from 'lucide-react';
import axios from 'axios';
import { API } from '../../api/config';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';
import { api } from '../../api/http.js';

export const TransferenciasView = ({ stores, inventory, session, refreshData, users, products }) => {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterOrigin, setFilterOrigin] = useState('');
  const [filterDest, setFilterDest] = useState('');
  const [filterUser, setFilterUser] = useState('');
  
  const [showModal, setShowModal] = useState(false);
  const [originStoreId, setOriginStoreId] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [destStoreId, setDestStoreId] = useState('');
  const [selectedItems, setSelectedItems] = useState([]);
  
  const centralStore = stores?.find(s => Boolean(s.is_central_store));
  const originStores = stores?.filter(s => Boolean(s.is_central_store));
  const selectableOriginStores = (originStores && originStores.length > 0) ? originStores : (stores || []);

  const handleOpenModal = () => {
    if (centralStore) {
      setOriginStoreId(String(centralStore.id));
    } else if (stores && stores.length > 0) {
      setOriginStoreId(String(stores[0].id));
    }
    setSelectedItems([]);
    setModelFilter('');
    setDestStoreId('');
    setShowModal(true);
  };
  
  const originInventory = inventory?.filter(i => i.store_id == originStoreId && originStoreId !== '') || [];

  const loadTransfers = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${API}/backoffice/inventory/transfers?tenantId=${session.tenantId}`;
      if (filterOrigin) url += `&originStoreId=${filterOrigin}`;
      if (filterDest) url += `&destStoreId=${filterDest}`;
      if (filterUser) url += `&userId=${filterUser}`;
      if (session?.role !== 'admin' && session?.storeId) {
        url += `&storeId=${session.storeId}`;
      }
      const res = await axios.get(url);
      setTransfers(res.data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [filterOrigin, filterDest, filterUser, session]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  const handleTransfer = async () => {
    if (!destStoreId) return alert('Seleccione tienda destino');
    if (selectedItems.length === 0) return alert('Seleccione al menos un dispositivo');
    try {
      await api.post(`/backoffice/inventory/transfer`, {
        tenantId: session.tenantId,
        originStoreId,
        destStoreId,
        inventoryIds: selectedItems,
        userId: session.id || session.userId
      });
      alert('Transferencia exitosa');
      setSelectedItems([]);
      setOriginStoreId('');
      setDestStoreId('');
      setShowModal(false);
      refreshData();
      loadTransfers();
    } catch(e) { alert('Error: ' + (e.response?.data?.error || e.message)); }
  };

  const handleRevert = async (id) => {
    if (!window.confirm('¿Está seguro de revertir esta transferencia? Los dispositivos volverán a la tienda de origen.')) return;
    try {
      await api.post(`/backoffice/inventory/transfers/${id}/revert`, {
        tenantId: session.tenantId,
        userId: session.id || session.userId
      });
      alert('Transferencia revertida exitosamente');
      refreshData();
      loadTransfers();
    } catch (e) {
      alert('Error al revertir: ' + (e.response?.data?.error || e.message));
    }
  };

  const toggleItem = (id) => {
    setSelectedItems(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <div className="space-y-10 pb-20 relative">
      <div className="flex justify-between items-center">
        <PageHeader title={t('Transferencias')} subtitle="Historial y movimientos de inventario" />
        <button 
          onClick={handleOpenModal} 
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 transition-all flex items-center gap-2"
        >
          <Plus size={16} /> {t('Nueva Transferencia')}
        </button>
      </div>

      <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-wrap gap-4">
        <div className="flex-1 min-w-[200px]">
          <label className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2 block">{t('Filtrar por Origen')}</label>
          <select value={filterOrigin} onChange={e => setFilterOrigin(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-4 font-bold text-slate-700 outline-none focus:border-blue-500 transition-all">
            <option value="">{t('Todas las tiendas')}</option>
            {stores?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2 block">{t('Filtrar por Destino')}</label>
          <select value={filterDest} onChange={e => setFilterDest(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-4 font-bold text-slate-700 outline-none focus:border-blue-500 transition-all">
            <option value="">{t('Todas las tiendas')}</option>
            {stores?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        {session?.role === 'admin' && (
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2 block">{t('Filtrar por Usuario')}</label>
            <select value={filterUser} onChange={e => setFilterUser(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-4 font-bold text-slate-700 outline-none focus:border-blue-500 transition-all">
              <option value="">{t('Todos los usuarios')}</option>
              {users?.filter(u => ['admin', 'manager'].includes(u.role)).map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-500 font-bold">{t('Cargando transferencias...')}</div>
        ) : transfers.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-16 h-16 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mx-auto mb-4">
              <ArrowRightLeft size={24} />
            </div>
            <p className="text-lg font-bold text-slate-800">{t('No hay transferencias registradas')}</p>
            <p className="text-sm text-slate-500">{t('Ajusta los filtros o crea una nueva transferencia.')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/50">
                <tr>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('ID / Fecha')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Origen')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Destino')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Cant. Equipos')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Usuario')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Estado')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest text-right">{t('Acciones')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {transfers.map(tr => (
                  <tr key={tr.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">TR-{tr.id.toString().padStart(4,'0')}</p>
                      <p className="text-xs font-medium text-slate-500">{new Date(tr.transferred_at).toLocaleString()}</p>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-700">{tr.origin_store_name || `Tienda ${tr.origin_store_id}`}</td>
                    <td className="px-6 py-4 font-bold text-slate-700">{tr.dest_store_name || `Tienda ${tr.dest_store_id}`}</td>
                    <td className="px-6 py-4 font-bold text-blue-600">{tr.total_items} {t('equipos')}</td>
                    <td className="px-6 py-4 font-medium text-slate-600">{tr.user_name || `User ${tr.user_id}`}</td>
                    <td className="px-6 py-4">
                      {tr.is_reverted ? (
                        <span className="px-3 py-1 bg-rose-50 text-rose-600 font-bold text-[10px] uppercase tracking-widest rounded-md">{t('Revertida')}</span>
                      ) : (
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 font-bold text-[10px] uppercase tracking-widest rounded-md">{t('Completada')}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {!tr.is_reverted && (
                        <button onClick={() => handleRevert(tr.id)} className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-1 inline-flex">
                          <RotateCcw size={14} /> {t('Revertir')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Modal Nueva Transferencia */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="bg-white rounded-[40px] shadow-2xl border border-slate-100 w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col relative animate-in zoom-in-95 duration-200">
            <div className="p-6 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h3 className="text-2xl font-black text-slate-800 tracking-tight">{t('Nueva Transferencia')}</h3>
                <p className="text-sm font-medium text-slate-500 mt-1">{t('Mueve dispositivos entre tiendas de forma segura.')}</p>
              </div>
              <button onClick={() => setShowModal(false)} className="w-10 h-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 md:p-8 flex-1 overflow-y-auto space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-50 p-6 rounded-[24px] border border-slate-200">
                  <label className="text-xs font-black uppercase text-slate-500 tracking-widest block mb-2">
                    {t('Tienda Origen')} {centralStore ? t('(Central Autorizada)') : ''}
                  </label>
                  <select value={originStoreId} onChange={e => { setOriginStoreId(e.target.value); setSelectedItems([]); setModelFilter(''); }} className="w-full bg-white border-2 border-slate-200 rounded-xl py-3 px-4 font-bold outline-none focus:border-blue-500 transition-all">
                    <option value="">{t('-- Seleccionar origen --')}</option>
                    {selectableOriginStores?.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} {s.is_central_store ? t('★ (Tienda Central)') : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="bg-slate-50 p-6 rounded-[24px] border border-slate-200">
                  <label className="text-xs font-black uppercase text-slate-500 tracking-widest block mb-2">{t('Tienda Destino')}</label>
                  <select value={destStoreId} onChange={e => setDestStoreId(e.target.value)} className="w-full bg-white border-2 border-slate-200 rounded-xl py-3 px-4 font-bold outline-none focus:border-emerald-500 transition-all">
                    <option value="">{t('-- Seleccionar destino --')}</option>
                    {stores?.filter(s => String(s.id) !== String(originStoreId)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
              
              {originStoreId && (
                <div className="bg-white border border-slate-200 rounded-[24px] overflow-hidden">
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center gap-4">
                    <h4 className="font-black text-slate-800 flex-shrink-0">{t('Inventario Disponible (')}{originInventory.length})</h4>
                    <select 
                      className="bg-white border border-slate-200 rounded-xl py-2 px-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500 w-64"
                      onChange={e => setModelFilter(e.target.value)}
                    >
                      <option value="">{t('Todos los modelos')}</option>
                      {Array.from(new Set(originInventory.map(i => `${i.model}|||${i.variant || ''}`))).map(mStr => {
                        const [m, v] = mStr.split('|||');
                        const prod = products?.find(p => {
                          const nameMatch = p.name?.toLowerCase() === m?.toLowerCase() || p.name?.toLowerCase().includes(m?.toLowerCase()) || m?.toLowerCase().includes(p.name?.toLowerCase());
                          const itemVar = (v || '').trim().toLowerCase();
                          const prodVar = (p.variant || '').trim().toLowerCase();
                          if (itemVar && prodVar) {
                            return nameMatch && (itemVar === prodVar || itemVar.includes(prodVar) || prodVar.includes(itemVar));
                          }
                          return nameMatch;
                        });
                        const brand = prod?.manufacturer || prod?.brand || prod?.marca || '';
                        const parts = [];
                        const baseName = prod?.name || m;
                        if (brand && !baseName?.toLowerCase().includes(brand.toLowerCase())) parts.push(brand);
                        parts.push(baseName);
                        const variant = prod?.variant || v;
                        if (variant && variant.trim() !== '' && variant.trim().toLowerCase() !== 'null') parts.push(variant);
                        const detailedModel = parts.join(' - ');
                        return (
                          <option key={mStr} value={mStr}>{detailedModel}</option>
                        );
                      })}
                    </select>
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest bg-white px-3 py-1 rounded-full border border-slate-200 flex-shrink-0">{selectedItems.length} {t('seleccionados')}</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-left">
                      <thead className="bg-white sticky top-0 border-b border-slate-100 shadow-sm z-10">
                        <tr>
                          <th className="px-4 py-3"><input type="checkbox" onChange={e => {
                            const filteredIds = (modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).map(i=>i.id);
                            if (e.target.checked) {
                              const newSelected = [...new Set([...selectedItems, ...filteredIds])];
                              setSelectedItems(newSelected);
                            } else {
                              setSelectedItems(selectedItems.filter(id => !filteredIds.includes(id)));
                            }
                          }} checked={
                            (()=>{
                              const filteredIds = (modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).map(i=>i.id);
                              return filteredIds.length > 0 && filteredIds.every(id => selectedItems.includes(id));
                            })()
                          } className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4" /></th>
                          <th className="px-4 py-3 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Modelo')}</th>
                          <th className="px-4 py-3 text-xs font-black text-slate-400 uppercase tracking-widest">{t('IMEI')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {(modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).map(item => {
                          const prod = products?.find(p => {
                            const nameMatch = p.name?.toLowerCase() === item.model?.toLowerCase() || p.name?.toLowerCase().includes(item.model?.toLowerCase()) || item.model?.toLowerCase().includes(p.name?.toLowerCase());
                            const itemVar = (item.variant || '').trim().toLowerCase();
                            const prodVar = (p.variant || '').trim().toLowerCase();
                            if (itemVar && prodVar) {
                              return nameMatch && (itemVar === prodVar || itemVar.includes(prodVar) || prodVar.includes(itemVar));
                            }
                            return nameMatch;
                          });
                          const brand = prod?.manufacturer || prod?.brand || prod?.marca || '';
                          const parts = [];
                          const baseName = prod?.name || item.model;
                          if (brand && !baseName?.toLowerCase().includes(brand.toLowerCase())) parts.push(brand);
                          parts.push(baseName);
                          const variant = prod?.variant || item.variant;
                          if (variant && variant.trim() !== '' && variant.trim().toLowerCase() !== 'null') parts.push(variant);
                          const detailedModel = parts.join(' - ');
                          return (
                            <tr key={item.id} className="hover:bg-blue-50/50 cursor-pointer transition-colors" onClick={() => toggleItem(item.id)}>
                              <td className="px-4 py-3"><input type="checkbox" checked={selectedItems.includes(item.id)} readOnly className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 pointer-events-none" /></td>
                              <td className="px-4 py-3 text-sm font-bold text-slate-800">{detailedModel}</td>
                              <td className="px-4 py-3 text-sm font-mono text-slate-600">{item.serial_number}</td>
                            </tr>
                          );
                        })}
                        {(modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).length === 0 && (
                          <tr>
                            <td colSpan="3" className="px-6 py-8 text-center text-slate-400 font-medium">{t('No hay inventario disponible.')}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="px-6 py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-2xl hover:bg-slate-50 transition-all text-xs uppercase tracking-widest">
                {t('Cancelar')}
              </button>
              <button 
                onClick={handleTransfer} 
                disabled={selectedItems.length === 0 || !destStoreId}
                className="px-8 py-3 bg-emerald-600 text-white font-black rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/30 text-xs uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <ArrowRightLeft size={16} /> {t('Transferir (')}{selectedItems.length}{t(') Equipos')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
