import { useState } from 'react';
import { Plus, Store, Edit, X, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { API } from '../../api/config';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';

export const UsersView = ({ users, structure, session, refreshData }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userFormData, setUserFormData] = useState({
    contact_name: '',
    email: '',
    username: '',
    password: '',
    org_id: '',
    scope_role: 'STAFF'
  });

  const handleOpenNew = () => {
    setEditingUser(null);
    setUserFormData({
      contact_name: '',
      email: '',
      username: '',
      password: '',
      org_id: '',
      scope_role: 'STAFF'
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (u) => {
    setEditingUser(u);
    setUserFormData({
      contact_name: u.contact_name || '',
      email: u.email || '',
      username: u.username || '',
      password: '',
      org_id: u.org_id || '',
      scope_role: u.scope_role || 'STAFF'
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const cleanUsername = userFormData.username.trim();
    if (!cleanUsername) {
      return alert('El nombre de usuario es obligatorio.');
    }
    if (!editingUser?.id && !userFormData.password) {
      return alert('La contraseña es requerida para nuevos usuarios.');
    }

    const payload = {
      contact_name: userFormData.contact_name,
      email: userFormData.email,
      username: cleanUsername,
      password: userFormData.password || undefined,
      org_id: userFormData.org_id || null,
      scope_role: userFormData.scope_role,
      tenantId: session?.tenantId || session?.tenant_id || localStorage.getItem('tenantId')
    };

    try {
      if (editingUser?.id) {
        await axios.put(`${API}/backoffice/users/${editingUser.id}`, payload);
      } else {
        await axios.post(`${API}/backoffice/users`, payload);
      }
      setModalOpen(false);
      refreshData();
    } catch (err) {
      alert('Error guardando usuario: ' + (err.response?.data?.error || err.response?.data?.message || err.message));
    }
  };

  const handleDelete = async (id, name) => {
    if(!confirm(`¿Seguro que deseas eliminar al usuario ${name}?`)) return;
    const tenantId = session?.tenantId || session?.tenant_id || localStorage.getItem('tenantId');
    try {
      await axios.delete(`${API}/backoffice/users/${id}?tenantId=${tenantId}`);
      refreshData();
    } catch (err) {
      alert('Error eliminando usuario: ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <PageHeader 
        title={t('Gestión de Usuarios')} 
        subtitle="Administra los accesos y asigna usuarios a la estructura organizacional"
        action={
          <button onClick={handleOpenNew} className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 hover:scale-105 transition-all flex items-center gap-2">
            <Plus size={16} /> {t('Nuevo Usuario')}
          </button>
        }
      />

      <Table
        cols={['Contacto', 'Usuario', 'Nodo Asignado', 'Rol de Nodo', 'Acciones']}
        rows={users}
        render={u => (
          <>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-700 text-sm">{u.contact_name || u.username || t('Sin Nombre')}</p>
              <p className="text-xs text-slate-400 font-medium">{u.email || t('Sin correo registrado')}</p>
            </td>
            <td className="px-8 py-5">
              <p className="font-mono text-blue-600 font-bold text-xs">{u.username || 'N/A'}</p>
            </td>
            <td className="px-8 py-5">
              {u.org_name ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs">
                  <Store size={14} /> {u.org_name}
                </div>
              ) : <span className="text-slate-300 font-bold text-xs italic">{t('Sin Asignar')}</span>}
            </td>
            <td className="px-8 py-5">
              <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg ${u.scope_role === 'MANAGER' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                {u.scope_role || u.global_role || 'N/A'}
              </span>
            </td>
            <td className="px-8 py-5 text-right">
              <div className="flex items-center justify-end gap-1">
                <button onClick={() => handleOpenEdit(u)} className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 transition-all" title={t('Editar')}><Edit size={16}/></button>
                <button onClick={() => handleDelete(u.id, u.contact_name || u.username)} className="p-2 hover:bg-rose-50 hover:text-rose-600 rounded-xl text-slate-400 transition-all" title={t('Eliminar')}><Trash2 size={16}/></button>
              </div>
            </td>
          </>
        )}
        renderMobile={u => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-bold text-slate-700 text-base">{u.contact_name || u.username || t('Sin Nombre')}</p>
                <p className="font-mono text-blue-600 font-bold text-xs mt-0.5">{u.username || 'N/A'}</p>
              </div>
              <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg ${u.scope_role === 'MANAGER' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                {u.scope_role || u.global_role || 'N/A'}
              </span>
            </div>
            <div className="pt-4 border-t border-slate-50 flex justify-between items-center">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-slate-400 font-medium">{u.email || t('Sin correo')}</span>
                {u.org_name ? (
                  <div className="inline-flex items-center gap-1.5 text-slate-500 font-bold text-xs">
                    <Store size={12} /> {u.org_name}
                  </div>
                ) : <span className="text-slate-300 font-bold text-xs italic">{t('Sin Asignar')}</span>}
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => handleOpenEdit(u)} className="p-2.5 bg-slate-50 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 transition-all"><Edit size={16}/></button>
                <button onClick={() => handleDelete(u.id, u.contact_name || u.username)} className="p-2.5 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 rounded-xl text-slate-400 transition-all"><Trash2 size={16}/></button>
              </div>
            </div>
          </div>
        )}
      />

      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-[40px] w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="p-5 md:p-8 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-2xl font-black tracking-tight text-slate-900">
                    {editingUser ? t('Editar Usuario') : t('Asignar Rol de Usuario')}
                  </h3>
                  <p className="text-slate-400 font-bold text-xs mt-1">
                    {editingUser ? `Configurando acceso de ${editingUser.contact_name || editingUser.username}` : t('Crea y asigna permisos a un nuevo usuario')}
                  </p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-10 h-10 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center hover:bg-slate-100 hover:text-slate-700 transition-colors"><X size={20} /></button>
              </div>
              <div className="p-5 md:p-8 space-y-6 overflow-y-auto">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nombre Completo')}</label>
                      <input 
                        required 
                        value={userFormData.contact_name} 
                        onChange={e => setUserFormData({ ...userFormData, contact_name: e.target.value })}
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Email')}</label>
                      <input 
                        type="email" 
                        value={userFormData.email} 
                        onChange={e => setUserFormData({ ...userFormData, email: e.target.value })}
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" 
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Usuario')}</label>
                      <input 
                        required 
                        readOnly={!!editingUser?.id} 
                        value={userFormData.username} 
                        onChange={e => setUserFormData({ ...userFormData, username: e.target.value })}
                        autoComplete="off" 
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all read-only:bg-slate-200 read-only:text-slate-500" 
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">
                        {t('Contraseña')} {editingUser?.id ? t('(Dejar en blanco para no cambiar)') : ''}
                      </label>
                      <input 
                        type="password" 
                        placeholder={editingUser?.id ? "••••••••" : t('Ingresa contraseña...')} 
                        required={!editingUser?.id} 
                        value={userFormData.password} 
                        onChange={e => setUserFormData({ ...userFormData, password: e.target.value })}
                        autoComplete="new-password" 
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" 
                      />
                    </div>
                  </div>
                  
                  <div className="pt-4 border-t border-slate-100 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-800">{t('Asignación de Rol Organizacional')}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nodo Asignado (Tienda/Sucursal)')}</label>
                        <select 
                          value={userFormData.org_id} 
                          onChange={e => setUserFormData({ ...userFormData, org_id: e.target.value })}
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all"
                        >
                          <option value="">{t('-- Sin Asignar --')}</option>
                          {structure.map(s => (
                            <option key={s.id} value={s.id}>{s.name} ({s.type})</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nivel de Acceso (Rol)')}</label>
                        <select 
                          value={userFormData.scope_role} 
                          onChange={e => setUserFormData({ ...userFormData, scope_role: e.target.value })}
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all"
                        >
                          <option value="STAFF">{t('Vendedor / Staff')}</option>
                          <option value="MANAGER">{t('Gerente / Manager')}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
                <button type="button" onClick={handleSave} className="w-full bg-blue-600 text-white font-black text-sm uppercase tracking-widest py-4 rounded-2xl shadow-lg shadow-blue-600/30 hover:bg-blue-700 transition-all shrink-0">
                  {t('Guardar Usuario')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
