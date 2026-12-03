import Link from 'next/link';

export const metadata = {
  title: 'Risks & Disclaimers | JoobEscrow',
  description: 'Understand the risks involved in using JoobEscrow. We believe in complete transparency.',
  alternates: { canonical: '/risks' },
};

export default function RisksPage() {
  return (
    <div className="w-full max-w-4xl mx-auto py-16 px-4">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">Risks & <span className="text-gradient">Disclaimers</span></h1>
        <p className="text-gray-400 text-lg">We believe in full transparency. Before using JoobEscrow, please read and understand the following risks.</p>
      </div>

      <div className="space-y-6">
        <div className="glass-panel p-8">
          <h2 className="text-xl font-bold text-white mb-3">1. Smart Contract Risk</h2>
          <p className="text-gray-400">
            While our smart contracts were audited by SpyWolf (an independent Web3 security firm), there is always a non-zero risk of undiscovered vulnerabilities in any software. If a critical bug is exploited, funds locked in the escrow could be lost. We reduce this risk with an independent audit, a Safe multisig for admin actions and an emergency pause.
          </p>
        </div>

        <div className="glass-panel p-8">
          <h2 className="text-xl font-bold text-white mb-3">2. Non-Custodial Nature</h2>
          <p className="text-gray-400">
            JoobEscrow is a decentralized, non-custodial protocol. We do not have access to your private keys, nor can we arbitrarily move your funds outside of the strict rules defined by the smart contract. If you lose access to your wallet, JoobEscrow cannot recover your funds.
          </p>
        </div>

        <div className="glass-panel p-8">
          <h2 className="text-xl font-bold text-white mb-3">3. Irreversibility of Blockchain Transactions</h2>
          <p className="text-gray-400">
            Transactions on the BNB Smart Chain (BSC) are permanent and irreversible. If you release funds to a provider prematurely, or send funds to the wrong address, those actions cannot be undone by JoobEscrow or anyone else. Always double-check contract addresses and wallet addresses before signing a transaction.
          </p>
        </div>

        <div className="glass-panel p-8">
          <h2 className="text-xl font-bold text-white mb-3">4. Asset Volatility</h2>
          <p className="text-gray-400">
            While escrows only hold USDT and USDC to limit volatility, the underlying blockchain networks and assets are subject to extreme market fluctuations. JoobEscrow is not responsible for any loss of purchasing power that occurs while funds are locked in escrow.
          </p>
        </div>

        <div className="glass-panel p-8 border-yellow-500/30 bg-yellow-900/10">
          <h2 className="text-xl font-bold text-yellow-500 mb-3">5. Dispute Resolution by the Multisig</h2>
          <p className="text-gray-400">
            In the event of a dispute, the JoobEscrow Safe multisig (3 of 5 signers) acts as a neutral third party and settles it based on the evidence provided, with any split from 0% to 100% recorded on-chain. By using the platform, you agree to abide by this final decision. If a dispute remains unresolved for 30 days, the protocol has a &quot;stale dispute&quot; fallback that allows either party (client or provider) to trigger a 50/50 split of the funds.
          </p>
        </div>

        <div className="glass-panel p-8 border-blue-500/30 bg-blue-900/10">
          <h2 className="text-xl font-bold text-white mb-3">6. Your responsibility</h2>
          <p className="text-gray-400">
            JoobEscrow is a non-custodial software protocol. It does not provide investment services, financial advice, or portfolio management. Users interact directly with smart contracts on the blockchain. You are entirely responsible for ensuring that your transactions comply with the rules that apply where you live.
          </p>
        </div>

        <div className="glass-panel p-8 border-blue-500/30 bg-blue-900/10">
          <h2 className="text-xl font-bold text-white mb-3">7. Third-party services</h2>
          <p className="text-gray-400">
            Card payments (Transak), payments from other networks (LI.FI and bridges) and email or Google sign-in (Reown) are run by third parties. They can be delayed, refused, unavailable or charge fees that JoobEscrow does not control. Only the escrow contract on BNB Smart Chain decides where the funds go.
          </p>
        </div>
      </div>

      <div className="mt-12 text-center">
        <Link href="/security" className="btn btn-outline mr-4">
          View Security Audit
        </Link>
        <Link href="/app" className="btn btn-primary">
          I Understand, Continue to App
        </Link>
      </div>
    </div>
  );
}
