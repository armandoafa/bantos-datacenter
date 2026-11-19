import { useState } from 'react';
import { Plus, Building2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { API } from '../../api/config';
import { OrgTreeNode } from './OrgTreeNode';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';

export const OrganizationView = ({ structure, session, refreshData, users = [] }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState(null);
  const [nodeType, setNodeType] = useState('Manager');
  
  const rootNodes = (structure || []).filter(item => !item.parent_id);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    
    if (!payload.name || payload.name.trim() === '') {
      alert('El nombre del nodo no puede estar en blanco.');
      return;
    }
    payload.name = payload.name.trim();
    payload.tenantId = session.tenantId;
    payload.is_central_store = payload.is_central_store === 'on' || payload.is_central_store === 'true' || payload.is_central_store === true;

    try {
      if (editingNode?.id) {
        await axios.put(`${API}/backoffice/org-structure/${editingNode.id}`, payload);
      } else {
        await axios.post(`${API}/backoffice/org-structure`, payload);
      }
      setModalOpen(false);
      refreshData();
    } catch (err) {
      alert('Error guardando el nodo: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/backoffice/org-structure/${id}?tenantId=${session.tenantId}`);
      refreshData();
    } catch (err) {
      alert('Error eliminando el nodo: ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className="space-y-10 pb-20">
      <PageHeader 
        title={t('Jerarquía Organizacional')} 
        subtitle="Visualización y gestión del árbol operativo"
        action={
          <button onClick={() => { setEditingNode(null); setNodeType('Manager'); setModalOpen(true); }} className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 hover:scale-105 transition-all flex items-center gap-2">
            <Plus size={16} /> {t('Nueva Unidad')}
          </button>
        }
      />

      <div className="bg-slate-100/50 rounded-[48px] p-5 md:p-8 border border-slate-200/30 space-y-3">
        {rootNodes.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-50 rounded-[28px] flex items-center justify-center mx-auto text-slate-200">
              <Building2 size={32} />
            </div>
            <div>
              <p className="text-slate-400 font-black uppercase tracking-[0.2em] text-xs">{t('Sin Estructura Detectada')}</p>
              <p className="text-slate-300 font-bold text-[10px] mt-1">{t('Crea un nodo o ejecuta la sincronización')}</p>
            </div>
          </div>
        ) : (
          rootNodes.map(node => (
            <OrgTreeNode key={node.id} node={node} items={structure} users={users} onEdit={(n) => { setEditingNode(n); setNodeType(n.type || 'Manager'); setModalOpen(true); }} onDelete={handleDelete} />
          ))
        )}
      </div>

      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-[40px] w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="p-5 md:p-8 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-2xl font-black tracking-tight text-slate-900">{editingNode ? t('Editar Unidad') : t('Nueva Unidad')}</h3>
                  <p className="text-slate-400 font-bold text-xs mt-1">{t('Configuración de jerarquía y propiedades')}</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-10 h-10 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center hover:bg-slate-100 hover:text-slate-700 transition-colors"><X size={20} /></button>
              </div>
              <form onSubmit={handleSave} autoComplete="off" className="p-5 md:p-8 space-y-6 overflow-y-auto">
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nombre del Nodo')}</label>
                    <input name="name" defaultValue={editingNode?.name || ''} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Tipo')}</label>
                      <select name="type" required value={nodeType} onChange={(e) => setNodeType(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all">
                        <option value="Administración">{t('Administración')}</option>
                        <option value="Manager">{t('Manager (Tienda)')}</option>
                        <option value="Agente">{t('Agente')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nodo Padre')}</label>
                      <select name="parent_id" defaultValue={editingNode?.parent_id || ''} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all">
                        <option value="">{t('-- Ninguno (Raíz) --')}</option>
                        {structure.filter(s => s.id !== editingNode?.id).map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.type})</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Usuario Asignado')}</label>
                    <select name="user_id" defaultValue={editingNode?.user_id || ''} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all">
                      <option value="">{t('-- Sin usuario asignado --')}</option>
                      {users.filter(u => {
                        const g = (u.global_role || '').toLowerCase();
                        const s = (u.scope_role || '').toLowerCase();
                        if (u.id === editingNode?.user_id) return true;
                        if (nodeType === 'Administración') return g === 'admin' || g === 'superadmin';
                        if (nodeType === 'Manager') return g === 'manager' || s === 'manager' || g === 'admin';
                        if (nodeType === 'Agente') return g === 'agent' || s === 'staff' || s === 'agent';
                        return true;
                      }).map(u => (
                        <option key={u.id} value={u.id}>{u.contact_name || u.username} ({u.email})</option>
                      ))}
                    </select>
                    {editingNode?.administrator && !editingNode?.user_id && (
                      <p className="text-[11px] font-bold text-amber-600 mt-2 ml-2">
                        {t('Responsable heredado de Upya: "')}{editingNode.administrator}{t('" (no es un usuario del LMS). Asigna un usuario para reemplazarlo.')}
                      </p>
                    )}
                  </div>
                  {nodeType === 'Manager' && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input 
                          type="checkbox" 
                          name="is_central_store" 
                          defaultChecked={Boolean(editingNode?.is_central_store)} 
                          className="w-5 h-5 accent-blue-600 rounded cursor-pointer" 
                        />
                        <span className="text-xs font-black uppercase tracking-wider text-amber-900">
                          {t('Establecer como Tienda Central de Transferencias')}
                        </span>
                      </label>
                      <p className="text-[10px] font-bold text-amber-700/80 leading-relaxed pl-8">
                        {t('Al marcar esta tienda, se autoriza de manera exclusiva como el origen de transferencias de inventario para este tenant.')}
                      </p>
                    </div>
                  )}
                  <input type="hidden" name="administrator" value={users.find(u => u.id === editingNode?.user_id)?.contact_name || editingNode?.administrator || ''} />
                </div>
                <button type="submit" className="w-full bg-blue-600 text-white font-black text-sm uppercase tracking-widest py-4 rounded-2xl shadow-lg shadow-blue-600/30 hover:bg-blue-700 transition-all shrink-0">
                  {t('Guardar Nodo')}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
