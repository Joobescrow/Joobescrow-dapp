'use client';

// « Send to another network » apres un retrait reussi : ouvre BridgePanel en sens « out »
// (USDT/USDC sur BSC -> token et chaine choisis), montant et jeton preremplis avec ce qui vient d'etre retire.
import BridgePanel from './BridgePanel';
import './CreateEscrowModal.css';

export default function BridgeOutModal({ amount, sym = 'USDT', onClose, onDone }) {
  return (
    <div className="modal-overlay">
      <div className="modal-content is-form" style={{ maxWidth: '520px' }}>
        <BridgePanel
          initialDirection="out"
          lockDirection
          initialStable={sym}
          initialAmount={amount}
          onClose={onClose}
          onDone={onDone}
        />
      </div>
    </div>
  );
}
