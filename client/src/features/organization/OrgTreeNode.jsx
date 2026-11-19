import { useState } from 'react';
import { Users, ChevronDown, ChevronRight, Building2, Globe, Edit, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { t } from '../../shared/t';

export const OrgTreeNode = ({ node, items, level = 0, onEdit, onDelete, users = [] }) => {
  const children = items.filter(item => item.parent_id === node.id);
  const [isExpanded, setIsExpanded] = useState(level < 1);
  const hasChildren = children.length > 0;

  const icons = { 'Administración': Globe, 'Manager': Building2, 'Agente': Users };
  const Icon = icons[node.type] || Building2;
  
  const colors = {
    'Administración': 'text-blue-600',
    'Manager': 'text-amber-600',
    'Agente': 'text-emerald-600',
  };
  const color = colors[node.type] || 'text-slate-400';

  const childLabels = {
    COUNTRY: 'Regiones',
    REGION: 'Sucursales',
    BRANCH: 'Tiendas',
    'Manager': 'Agentes',
    'Agente': 'Hijos'
  };
  const childLabel = childLabels[node.type] || 'Hijos';

  const assignedUser = users.find(u => u.id === node.user_id);
  const responsibleName = assignedUser ? (assignedUser.contact_name || assignedUser.username) : (node.administrator || 'Sin Responsable');

  return (
    <div className="space-y-2">
      <div 
        className={`flex items-center gap-4 p-4 rounded-[28px] border transition-all ${isExpanded ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-50/50 border-transparent hover:bg-white hover:border-slate-100'}`}
        style={{ marginLeft: `${level * 24}px` }}
      >
        <button 
          onClick={() => setIsExpanded(!isExpanded)}
          className={`p-1.5 rounded-lg transition-all ${hasChildren ? 'hover:bg-slate-100' : 'opacity-0 cursor-default'}`}
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center bg-white shadow-sm border border-slate-100 ${color}`}>
          <Icon size={18} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 overflow-hidden flex-wrap">
            <h4 className="font-black text-slate-800 text-sm tracking-tight leading-none truncate">{node.name}</h4>
            <span className={`text-[8px] font-black uppercase tracking-[0.15em] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-400 shrink-0`}>
              {node.type}
            </span>
            {Boolean(node.is_central_store) && (
              <span className="text-[8px] font-black uppercase tracking-[0.15em] px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 border border-amber-300 shrink-0 flex items-center gap-1">
                {t('Central de Transferencias')}
              </span>
            )}
          </div>
          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1 truncate">
            {responsibleName} • {node.upya_id}
          </p>
        </div>

        <div className="flex items-center gap-4 pr-2">
          <div className="text-right shrink-0">
            <p className="text-[8px] font-black uppercase tracking-widest text-slate-300">{childLabel}</p>
            <p className="text-[11px] font-black text-slate-700 leading-none mt-0.5">{children.length}</p>
          </div>
          <button onClick={() => onEdit(node)} className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 transition-all"><Edit size={14} /></button>
          <button onClick={() => { if(confirm(`¿Eliminar el nodo ${node.name}? Los nodos hijos quedarán sin padre.`)) onDelete(node.id); }} className="p-2 hover:bg-red-50 hover:text-red-600 rounded-xl text-slate-400 transition-all"><Trash2 size={14} /></button>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && hasChildren && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            {children.map(child => (
              <OrgTreeNode key={child.id} node={child} items={items} level={level + 1} users={users} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
