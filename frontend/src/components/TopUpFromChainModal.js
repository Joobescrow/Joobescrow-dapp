'use client';

// « Funds on another chain? » sur la page de depot : le bridge en sens « entree » seulement
// (USDT/USDC livres sur le propre wallet BSC), dans une fenetre. Logique dans BridgePanel.
import BridgePanel from './BridgePanel';
import './CreateEscrowModal.css';

export default function TopUpFromChainModal({ onClose, onDone }) {
  return (
    <div className="modal-overlay">
      <div className="modal-content is-form" style={{ maxWidth: '520px' }}>
        <BridgePanel initialDirection="in" lockDirection onClose={onClose} onDone={onDone} />
      </div>
    </div>
  );
}
