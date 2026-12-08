import ReputationClient from './[address]/ReputationClient';

// /u : recherche d'un profil de reputation (sans wallet d'exemple impose).
export const metadata = {
  title: 'Check a wallet | JoobEscrow',
  description: 'Look up the public JoobEscrow track record of any wallet: completed deals, volume, disputes and counterparties, read directly from the smart contracts.',
};

export default function ReputationLookupPage() {
  return <ReputationClient address={null} lookupOnly />;
}
