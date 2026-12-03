// Appel a l'action affiche sur un escrow de demo termine (RELEASED / RESOLVED).
// 03/12/2026 : la demo pousse d'abord vers un premier vrai lien de paiement (/pay), la presale passe en second.
// Contrat de staking JOOB (audite SpyWolf, ouvre apres le TGE).
export const STAKING_ADDRESS = '0x7949528182876027b1F4B2e43E3a46eb2dADD32b';

export const DEMO_CTA = {
  paragraphs: [
    'You just ran a real escrow on BNB Chain, with no one in the middle.',
    'Now use it for a real deal: create a payment link for your next client. They pay by card or crypto, you get paid on release.',
  ],
  primary: { label: 'Create your first payment link', href: '/pay' },
  secondary: { label: 'Join the JOOB Presale', href: '/presale' },
  // Message pret a envoyer au client, a completer avec le lien de paiement.
  clientMessage: 'I use JoobEscrow to get paid safely: your payment stays locked in an audited smart contract on BNB Chain until you confirm delivery, and you pay no fee. You can pay by card or crypto. Here is my payment link: ',
  copyLabel: 'Copy a message for your client',
};
