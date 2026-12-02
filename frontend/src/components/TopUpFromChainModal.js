'use client';

// « Funds on another chain? » sur la page de depot : le bridge en sens « entree » seulement
// (USDT/USDC livres sur le propre wallet BSC), dans une fenetre. Logique dans BridgePanel.
import BridgePanel from './BridgePanel';
import { BRIDGE_IN_TO_ESCROW_ENABLED } from '../config/crossChainTopUp';
import './CreateEscrowModal.css';

export default function TopUpFromChainModal({ onClose, onDone, onPayNow }) {
  const doneAction = BRIDGE_IN_TO_ESCROW_ENABLED && onPayNow
    ? { label: 'Pay someone now', onClick: onPayNow }
    : null;

  return (
    <div className="modal-overlay">
      <div className="modal-content is-form" style={{ maxWidth: '520px' }}>
        <BridgePanel initialDirection="in" lockDirection doneAction={doneAction} onClose={onClose} onDone={onDone} />
      </div>
    </div>
  );
}
