import { ActionModal } from '../actions/ActionModal';
import { ClientModal } from '../clients/ClientModal';
import { ContractModal } from '../contracts/ContractModal';
import { SettlementModal } from '../contracts/SettlementModal';
import { SignatureModal } from '../contracts/SignatureModal';
import { DataCollectionModal } from '../dataCollections/DataCollectionModal';
import { PaymentModal } from '../payments/PaymentModal';
import { ProductModal } from '../products/ProductModal';
import { TermModal } from '../terms/TermModal';
import { TrustonicDeviceModal } from '../trustonic/TrustonicDeviceModal';

export const AppModals = ({ modalState, setModalState, handleSaveProduct, data, handleAddInventory, handleEditInventory, refreshData, session, activeScope, handleSaveTerm, globalSettings, handleSaveCollection, handleSaveAction, handleSavePayment, handleSaveContract, handleOpenPaymentForContract, handleSaveSignature, handleSaveDevice, handleSaveClient, handleGenerateWallet }) => {
  return (
    <>
    <ProductModal isOpen={modalState.open && modalState.type === 'product'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveProduct} product={modalState.item} inventory={data.inventory} products={data.products} users={data.users} structure={data.orgStructure} onAddInventory={handleAddInventory} onEditInventory={handleEditInventory} refreshData={refreshData} session={session} activeScope={activeScope} trustonicDevices={data.trustonic?.devices || []} />
    <TermModal isOpen={modalState.open && modalState.type === 'term'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveTerm} term={modalState.item} globalSettings={globalSettings} tenantId={session?.tenantId || session?.tenant_id} />
    <DataCollectionModal isOpen={modalState.open && modalState.type === 'collection'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveCollection} collection={modalState.item} />
    <ActionModal isOpen={modalState.open && modalState.type === 'action'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveAction} action={modalState.item} />
    <PaymentModal isOpen={modalState.open && modalState.type === 'payment'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSavePayment} payment={modalState.item} clients={data.clients} contracts={data.contracts} session={session} products={data.products} inventory={data.inventory} deals={data.paymentPlans} onOpenClientModal={() => setModalState({ type: 'client', open: true, item: null })} onSaveContract={handleSaveContract} globalSettings={globalSettings} />
    <ContractModal isOpen={modalState.open && modalState.type === 'contract'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveContract} contract={modalState.item} clients={data.clients} products={data.products} inventory={data.inventory} paymentPlans={data.paymentPlans} tenantId={session?.tenantId} onOpenPayment={handleOpenPaymentForContract} payments={data.payments} />
    <SignatureModal isOpen={modalState.open && modalState.type === 'signature'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveSignature} contract={modalState.item} />
    <TrustonicDeviceModal isOpen={modalState.open && modalState.type === 'trustonic-device'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveDevice} device={modalState.item} />
    <ClientModal isOpen={modalState.open && modalState.type === 'client'} onClose={() => setModalState({ type: null, open: false, item: null })} client={modalState.item} onSave={handleSaveClient} onGenerateWallet={handleGenerateWallet} orgStructure={data.orgStructure} />
    <SettlementModal isOpen={modalState.open && modalState.type === 'settlement'} onClose={() => setModalState({ type: null, open: false, item: null })} contract={modalState.item} session={session} onSettled={refreshData} />
    </>
  );
};
