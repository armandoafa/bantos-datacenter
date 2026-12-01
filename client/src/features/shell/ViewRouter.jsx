import { useTranslation } from 'react-i18next';
import MessagingSetup from '../../MessagingSetup';
import ConfigSetup from '../../ConfigSetup';
import { api } from '../../api/http.js';
import { ActionFormView } from '../actions/ActionFormView';
import { ActionsView } from '../actions/ActionsView';
import { ApiKeyManagementView } from '../apiKeys/ApiKeyManagementView';
import { AuditView } from '../audit/AuditView';
import { ClientsView } from '../clients/ClientsView';
import { ContractsView } from '../contracts/ContractsView';
import { DashboardView } from '../dashboard/DashboardView';
import { DataCollectionView } from '../dataCollections/DataCollectionView';
import { OrganizationView } from '../organization/OrganizationView';
import { PaymentsView } from '../payments/PaymentsView';
import { ProductsView } from '../products/ProductsView';
import { SyncView } from '../sync/SyncView';
import { TermsView } from '../terms/TermsView';
import { TransferenciasView } from '../transfers/TransferenciasView';
import { TrustonicDevicesView } from '../trustonic/TrustonicDevicesView';
import { TrustonicLogsView } from '../trustonic/TrustonicLogsView';
import { UsersView } from '../users/UsersView';
import { ViewErrorBoundary } from '../../shared/ViewErrorBoundary';
import { PlaceholderView } from '../../shared/ui/PlaceholderView';

export const ViewRouter = ({ view, summary, session, data, setView, setActionFormState, setModalState, refreshData, handleNewContract, handleSyncTrustonic, syncingTrustonic, handleSyncTrustonicLogs, syncingTrustonicLogs, handleSync, syncing, handleDeleteProduct, handleDeleteTerm, actionFormState, incompleteActions, globalSettings, handleSaveContract, handleSavePayment, navItems }) => {
  const { t } = useTranslation();
  return (
    <>
    {view === 'manage-dashboard' && (
      <DashboardView 
        summary={summary} 
        session={session} 
        data={data} 
        setView={setView}
        onNewSale={() => { setView('record-actions'); setActionFormState({ open: true, actionType: 'Nuevo Cliente', prefillData: null }); }}
        onNewPayment={() => { setView('manage-payments'); setModalState({ type: 'payment', open: true, item: null }); }}
      />
    )}
    {view === 'manage-clients' && (
      <ClientsView 
        clients={data.clients} 
        contracts={data.contracts}
        payments={data.payments}
        session={session}
        refreshData={refreshData}
        onEdit={(c) => setModalState({ type: 'client', open: true, item: c })} 
        onCreate={() => setModalState({ type: 'client', open: true, item: null })} 
      />
    )}
    {view === 'manage-contracts' && (
      <ContractsView 
        contracts={data.contracts} 
        onNew={handleNewContract}
        onEdit={(c) => setModalState({ type: 'contract', open: true, item: c })} 
        onSign={(c) => setModalState({ type: 'signature', open: true, item: c })}
        onSettle={(c) => setModalState({ type: 'payment', open: true, item: { _isFiniquito: true, contract_id: c.contract_number || c.upya_id, client_id: c.client_id } })}
        session={session}
      />
    )}

    {view === 'manage-trustonic' && (
      <TrustonicDevicesView 
        data={data.trustonic} 
        logs={data.trustonicLogs}
        onSync={handleSyncTrustonic} 
        syncing={syncingTrustonic} 
        onEdit={(d) => setModalState({ type: 'trustonic-device', open: true, item: d })}
        onCreate={() => setModalState({ type: 'trustonic-device', open: true, item: null })}
        session={session}
        onRefresh={refreshData}
      />
    )}
    {view === 'manage-trustonic-logs' && (
      <TrustonicLogsView 
        data={data.trustonicLogs} 
        onSync={handleSyncTrustonicLogs} 
        syncing={syncingTrustonicLogs} 
      />
    )}
    {view === 'manage-audit' && <AuditView audit={data.audit} />}
    {view === 'setup-system' && <SyncView onSync={handleSync} loading={syncing} />}
    {view === 'setup-messaging' && <MessagingSetup session={session} />}
    {view === 'setup-config' && <ConfigSetup session={session} />}
    {view === 'setup-products' && (
      <ViewErrorBoundary>
        <ProductsView 
          products={Array.isArray(data?.products) ? data.products : []} 
          onEdit={(p) => setModalState({ type: 'product', open: true, item: p })} 
          onCreate={() => setModalState({ type: 'product', open: true, item: null })} 
          onDelete={handleDeleteProduct} 
          onImportSuccess={refreshData} 
          tenantId={session?.tenantId} 
          user={session} 
        />
      </ViewErrorBoundary>
    )}
    {view === 'setup-data-collection' && <DataCollectionView collections={data.dataCollections} onEdit={(c) => setModalState({ type: 'collection', open: true, item: c })} onCreate={() => setModalState({ type: 'collection', open: true, item: null })} />}
    {view === 'setup-terms' && <TermsView deals={data.paymentPlans} onEdit={(d) => setModalState({ type: 'term', open: true, item: d })} onCreate={() => setModalState({ type: 'term', open: true, item: null })} onDelete={handleDeleteTerm} />}
    {view === 'setup-org' && <OrganizationView structure={data.orgStructure} session={session} refreshData={refreshData} users={data.users} />}
    {view === 'setup-users' && <UsersView users={data.users} structure={data.orgStructure} session={session} refreshData={refreshData} />}
    {view === 'setup-transfers' && <TransferenciasView stores={data.orgStructure?.filter(o => o.type === 'Manager' || o.type === 'BRANCH')} inventory={data.inventory} session={session} refreshData={refreshData} users={data.users} products={data.products} />}
    {view === 'setup-apikeys' && <ApiKeyManagementView session={session} />}

    {/* Navigational state for Actions Form vs List */}
    {view === 'record-actions' && !actionFormState.open && (
      <ActionsView incompleteActions={incompleteActions} session={session} onRefresh={refreshData} onNavigate={(actionType, prefillData = null) => setActionFormState({ open: true, actionType, prefillData })} />
    )}
      {view === 'record-actions' && actionFormState.open && (
        <ActionFormView 
          actionType={actionFormState.actionType} 
          prefillData={actionFormState.prefillData} 
          deals={data.paymentPlans} 
          products={data.products} 
          inventory={data.inventory}
          clients={data.clients}
          session={session}
          globalSettings={globalSettings}
          onOpenClientModal={() => setModalState({ type: 'client', open: true, item: null })}
          onSaveContract={handleSaveContract}
          onSavePayment={handleSavePayment}
          onSaveDraft={async (updatedData) => {
            try {
              await api.post(`/backoffice/drafts`, {
                id: updatedData.id,
                tenant_id: session.tenant_id || session.tenantId,
                created_by_user_id: session.id,
                org_id: session.org_id || session.orgId || session.store_id || null,
                store_id: session.store_id || session.storeId || null,
                client_name: updatedData.clientName,
                device_name: updatedData.device,
                status: updatedData.status,
                payload: JSON.stringify(updatedData)
              });
              refreshData();
            } catch (e) {
              console.error("Error saving draft:", e);
            }
            setActionFormState({ open: false, actionType: null, prefillData: null });
          }}
          onDeleteDraft={async (id) => {
            try {
              await api.delete(`/backoffice/drafts/${id}?tenantId=${session.tenant_id || session.tenantId}`);
              refreshData();
            } catch(e) {
              console.error("Error deleting draft:", e);
            }
          }}
          // Registra (o convierte el borrador en) la venta completada para que aparezca en "Registros de Ventas".
          // Lanza error si falla, para que el asistente lo informe.
          onSaveSaleRecord={async (record) => {
            await api.post(`/backoffice/drafts`, {
              id: record.id,
              tenant_id: session.tenant_id || session.tenantId,
              created_by_user_id: session.id,
              org_id: session.org_id || session.orgId || session.store_id || null,
              store_id: session.store_id || session.storeId || null,
              client_name: record.clientName,
              device_name: record.device,
              status: record.status,
              payload: JSON.stringify(record)
            });
            refreshData();
          }}
          onBack={() => setActionFormState({ open: false, actionType: null, prefillData: null })} 
        />
      )}

    {view === 'manage-payments' && <PaymentsView payments={data.payments} onEdit={(p) => setModalState({ type: 'payment', open: true, item: p })} onCreate={() => setModalState({ type: 'payment', open: true, item: null })} session={session} />}

    {/* Fallbacks */}
    {['setup-templates', 'record-todos', 'record-comms'].includes(view) && (
      <PlaceholderView 
        title={navItems.flatMap(n => n.items).flatMap(i => [i, ...(i.children || [])]).find(x => x.id === view)?.label || t('Módulo')} 
        subtitle="Funcionalidad programada para la siguiente fase" 
      />
    )}
    </>
  );
};
