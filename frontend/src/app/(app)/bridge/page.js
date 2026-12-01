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
          <>
            <BridgePanel initialDirection={searchParams?.get('dir') === 'out' ? 'out' : 'in'} />
            <ul className="form-hint" style={{ margin: '16px 0 0', paddingLeft: '18px', lineHeight: 1.6 }}>
              <li>Move USDT or USDC into BNB Chain from 6 networks, or out to any token.</li>
              <li>Same wallet, nothing held by JoobEscrow. Usually 1 to 3 minutes.</li>
              <li>Adds a little BNB for gas when your wallet has none.</li>
            </ul>
            <p className="form-hint" style={{ margin: '12px 0 0', textAlign: 'center' }}>
              Powered by{' '}
              <a href="https://li.fi" target="_blank" rel="noopener noreferrer" style={{ color: '#bef264', fontWeight: 600 }}>LI.FI</a>
            </p>
          </>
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
