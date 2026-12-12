import Link from 'next/link';
import StakingClient from './StakingClient';

export const metadata = {
  title: 'JOOB Staking | JoobEscrow',
  description: 'Stake JOOB, earn JOOB in 30-day periods. Audited by SpyWolf, owned by the JoobEscrow Safe multisig, 7-day withdrawal delay, no guaranteed yield.',
  alternates: { canonical: '/staking' },
};

export default function StakingPage() {
  return (
    <div style={{ padding: '56px 16px 90px' }}>
      <StakingClient />
      <p style={{ textAlign: 'center', fontSize: '0.8rem', opacity: 0.6, marginTop: 32 }}>
        <Link href="/security">Audits and contracts</Link> · <Link href="/risks">Risks</Link> · Only official site: joobescrow.com
      </p>
    </div>
  );
}
