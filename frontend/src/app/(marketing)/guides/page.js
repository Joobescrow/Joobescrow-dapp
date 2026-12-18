import Link from 'next/link';
import { GUIDES } from '../../../config/guides';

export const metadata = {
  title: 'Guides: Paying Strangers Safely in Crypto | JoobEscrow',
  description: 'Short guides on paying freelancers, KOLs and OTC counterparties in USDT or USDC without sending first, using a non-custodial escrow on BNB Chain.',
  alternates: { canonical: '/guides' },
};

export default function GuidesPage() {
  return (
    <div className="w-full max-w-4xl mx-auto py-16 px-4">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4"><span className="text-gradient">Guides</span></h1>
        <p className="text-gray-400 text-lg">How to pay someone you do not know yet, without sending first.</p>
      </div>
      <div style={{ display: 'grid', gap: 16 }}>
        {GUIDES.map((g) => (
          <Link key={g.slug} href={`/guides/${g.slug}`} className="glass-panel p-6" style={{ display: 'block', textDecoration: 'none' }}>
            <h2 className="font-bold text-xl text-white mb-2">{g.title}</h2>
            <p className="text-gray-400">{g.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
