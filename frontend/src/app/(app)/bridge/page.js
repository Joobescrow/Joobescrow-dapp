'use client';

// Page /bridge : entree et sortie de BNB Chain sur le propre wallet de l'utilisateur (LI.FI).
// Cachee tant que TOPUP_ENABLED est faux, sauf en test avec ?topup=1.
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import BridgePanel from '../../../components/BridgePanel';
import { TOPUP_ENABLED, TOPUP_TEST_PARAM } from '../../../config/crossChainTopUp';
import '../../../components/CreateEscrowModal.css';

function BridgeContent() {
  const searchParams = useSearchParams();
  const visible = TOPUP_ENABLED || searchParams?.get(TOPUP_TEST_PARAM) === '1';
  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div className="modal-content is-form" style={{ maxWidth: '520px', width: '100%', position: 'relative' }}>
        {visible ? (
          <BridgePanel initialDirection={searchParams?.get('dir') === 'out' ? 'out' : 'in'} />
        ) : (
          <>
            <h2>Bridge</h2>
            <div className="modal-body"><p className="form-hint">Coming soon.</p></div>
          </>
        )}
      </div>
    </div>
  );
}

export default function BridgePage() {
  return (
    <Suspense fallback={null}>
      <BridgeContent />
    </Suspense>
  );
}
