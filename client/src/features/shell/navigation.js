// Menú lateral: definición de secciones y filtrado por rol.
import {
  LayoutDashboard, Users, FileText, Clock, CreditCard, Tag, Mail, Smartphone, Settings2, ShieldCheck,
  Building2, BookOpen, Zap, Activity, KeyRound, ArrowRightLeft
} from 'lucide-react';

export const buildNavItems = (t, isAdmin) => {
  const navItems = [
    { section: t('Operación'), items: [
      { id: 'manage-dashboard', label: t('Dashboard'), icon: LayoutDashboard },
      { id: 'setup', label: t('Setup'), icon: Settings2, children: [
        { id: 'setup-products', label: t('Productos'), icon: Tag },
        ...(isAdmin ? [{ id: 'setup-terms', label: t('Términos & Condiciones'), icon: ShieldCheck }] : []),
        ...(isAdmin ? [{ id: 'setup-org', label: t('Organización'), icon: Building2 }] : []),
        ...(isAdmin ? [{ id: 'setup-users', label: t('Usuarios'), icon: Users }] : []),
        ...(isAdmin ? [{ id: 'setup-transfers', label: t('Transferencias'), icon: ArrowRightLeft }] : []),
      ]},
      { id: 'records', label: t('Registro'), icon: BookOpen, children: [
        { id: 'record-actions', label: t('Ventas'), icon: Zap },
        { id: 'manage-clients', label: t('Clientes'), icon: Users },
        { id: 'manage-contracts', label: t('Contratos'), icon: FileText },
        { id: 'manage-payments', label: t('Pagos'), icon: CreditCard },
      ]},
      { id: 'trustonic-menu', label: t('Trustonic'), icon: Smartphone, children: [
        { id: 'manage-trustonic', label: t('Dispositivos'), icon: Smartphone },
        { id: 'manage-trustonic-logs', label: t('Movimientos'), icon: Activity },
      ]},
      { id: 'manage-audit', label: t('Auditoría'), icon: Clock },
    ]},
    ...(isAdmin ? [{ section: t('Estructura'), items: [
      { id: 'setup-messaging', label: t('Mensajería'), icon: Mail },
      { id: 'setup-config', label: t('Sistema'), icon: Settings2 },
      { id: 'setup-apikeys', label: t('Integraciones API'), icon: KeyRound }
    ]}] : []),
  ];
  return navItems;
};

export const filterNavForRole = (navItems, session) => {
  const isAgent = session?.role === 'agent' || session?.role === 'agente';
  const allowedAgentItems = ['manage-dashboard', 'setup-products', 'record-actions', 'manage-contracts', 'manage-payments'];

  return isAgent
    ? navItems.map(section => {
        const newItems = section.items.map(item => {
          if (allowedAgentItems.includes(item.id)) return item;
          if (item.children) {
            const filteredChildren = item.children.filter(child => allowedAgentItems.includes(child.id));
            if (filteredChildren.length > 0) {
              return { ...item, children: filteredChildren };
            }
          }
          return null;
        }).filter(Boolean);
        return { ...section, items: newItems };
      }).filter(section => section.items.length > 0)
    : navItems;
};
