import Link from 'next/link';
import styles from './marketing.module.css';
import AmbientConstellation from '../../components/AmbientConstellation';
import PresaleGlassCard from '../../components/PresaleGlassCard';
import { BSCN_PR_ESCROW_URL, DAPPBAY_URL } from '../../config/links';
import HomeFaq from '../../components/HomeFaq';
import HowToBuy from '../../components/HowToBuy';
import PromoBanner from '../../components/PromoBanner';
import { AUDITS, BSCSCAN, KYC_URL, PRESALE_ADDRESSES } from '../../config/presale';
import { TOKENOMICS, fmtM } from '../../config/tokenomics';
import { HOME_APP_ENTRIES } from '../../config/appEntry';
import { FEE_RANGE_TEXT } from '../../config/feeTiers';
import { JOOB_DISCOUNT_TIERS } from '../../config/joobDiscounts';

// Page orientee vente, epuree : un seul bouton plein par ecran (presale), une seule ligne de preuves
// sous le hero, le detail sur les pages dediees (/try, /compare, /tokenomics, /roadmap, /security, /faq).
// Plafond du contrat = vente + bonus et parrainage (163,5M JOOB).
const PRESALE_PCT = TOKENOMICS.filter((t) => t.name.startsWith('Presale')).reduce((a, t) => a + t.pct, 0);

// Utilites du token, reprises de la FAQ « What is JOOB? » (livrees progressivement, sans date garantie).
const BENEFITS = [
  { num: '01', title: 'Lower escrow fees', desc: `Live now: hold JOOB and get your escrow fees back, ${JOOB_DISCOUNT_TIERS.map((t) => `${t.pct}%`).join(', ').replace(/, ([^,]*)$/, ' or $1')} by tier, from ${JOOB_DISCOUNT_TIERS[0].minJoob.toLocaleString('en-US')} JOOB. Your presale allocation counts.` },
  { num: '02', title: 'On-chain staking', desc: 'Audited staking contract already deployed, opening after the TGE.' },
  { num: '03', title: 'Governance', desc: 'Vote on new categories, fee tiers and ecosystem grants.' },
];

const TRUST = [
  { label: 'Listed on BNB Chain DappBay', href: DAPPBAY_URL },
  { label: 'Audited by SpyWolf', href: AUDITS.PRESALE },
  { label: 'KYC verified', href: KYC_URL },
  { label: '3-of-5 Safe', href: `${BSCSCAN}/address/${PRESALE_ADDRESSES.SAFE}` },
  { label: 'Verified on BscScan', href: `${BSCSCAN}/address/${PRESALE_ADDRESSES.PRESALE}#code` },
  { label: 'Featured on BSC News', href: BSCN_PR_ESCROW_URL },
];

const META_TITLE = 'JOOB Presale Live | The token behind smart escrow | JoobEscrow';
const META_DESC = 'JOOB powers JoobEscrow, the audited non-custodial escrow live on BNB Smart Chain. Presale live, the price rises every 2 days. Contracts audited by SpyWolf, 3-of-5 Safe multisig.';

export const metadata = {
  title: META_TITLE,
  description: META_DESC,
  alternates: { canonical: '/' },
  openGraph: { title: META_TITLE, description: META_DESC, url: 'https://www.joobescrow.com/', type: 'website', images: [{ url: '/og-presale.png', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', title: META_TITLE, description: META_DESC, images: ['/og-presale.png'] },
};

export default function LandingPage() {
  return (
    <div className={styles.pageWrap}>
      <AmbientConstellation />

      {/* Hero Section */}
      <section className={styles.heroSection}>
        <div className={styles.container}>
          <PromoBanner cta />
          <div className={styles.heroGrid}>
            <div className={styles.heroLeft}>
              <div className={styles.pillBadge}>
                <span className={styles.pulseDot}></span>
                <span>PRESALE LIVE · THE PRICE RISES EVERY 2 DAYS</span>
              </div>

              <h1 className={styles.heroTitle}>
                Own the token behind <span className={styles.textGradient}>smart escrow.</span>
              </h1>

              <p className={styles.heroSubtitle}>
                JOOB powers JoobEscrow, the audited non-custodial escrow live on BNB Chain. The presale funds protocol growth.
              </p>

              <div className={styles.heroCtas}>
                <Link href="/presale" className="btn btn-primary" style={{ padding: '14px 34px', fontSize: '1rem' }}>
                  Join the Presale
                </Link>
                <Link href="/try" className="text-gradient font-bold hover:underline" style={{ fontSize: '0.98rem' }}>
                  Try the app with $1 →
                </Link>
              </div>
            </div>

            <div className={styles.heroRight}>
              <PresaleGlassCard />
            </div>
          </div>

          {/* Bandeau de confiance unique */}
          <div className={styles.trustBar}>
            {TRUST.map((t) => (
              t.internal ? (
                <Link key={t.label} href={t.href} className={styles.trustBarItem}>
                  {t.label} <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <a key={t.label} href={t.href} target="_blank" rel="noopener noreferrer" className={styles.trustBarItem}>
                  {t.label} <span aria-hidden="true">↗</span>
                </a>
              )
            ))}
          </div>
        </div>
      </section>

      {/* L'app en ligne : les 3 entrees (Pay someone, Get paid, Pay button) */}
      <section className={styles.section} id="app">
        <div className={styles.container}>
          <div className={styles.sectionHead}>
            <span className={styles.sectionTag}>THE ESCROW APP</span>
            <h2 className={styles.sectionTitle}>The app is live. <span className={styles.textGradient}>Use it today.</span></h2>
          </div>
          <div className={styles.appGrid}>
            {HOME_APP_ENTRIES.map((e) => (
              <Link key={e.key} href={e.href} className={`glass-panel ${styles.appCard}`}>
                <h3 className={styles.eraTitle}>{e.title}</h3>
                <p className={styles.eraDesc}>{e.desc}</p>
                <span className={styles.appCta}>{e.cta} <span aria-hidden="true">→</span></span>
              </Link>
            ))}
          </div>
          <p className={styles.factsLine}>
            Fees from {FEE_RANGE_TEXT}, paid by the provider. 0% for the client.{' '}
            <Link href="/compare" className="text-gradient font-bold hover:underline">Compare with the usual options →</Link>{' '}
            · <Link href="/shipped" className="text-gradient font-bold hover:underline">See everything we shipped →</Link>
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22 }}>
            <Link href="/app" className="btn btn-outline" style={{ padding: '12px 30px' }}>Launch app</Link>
          </div>
        </div>
      </section>

      {/* Offre B2B mise en avant : marketplaces, agences, desks OTC (page /business) */}
      <section className={styles.section} id="business">
        <div className={styles.container}>
          <div className="glass-panel" style={{ border: '1px solid #a3e635', boxShadow: '0 0 40px rgba(163,230,53,0.12)', borderRadius: 20, padding: '36px 28px', textAlign: 'center' }}>
            <span className={styles.sectionTag}>FOR BUSINESS</span>
            <h2 className={styles.sectionTitle}>Escrow for <span className={styles.textGradient}>your marketplace</span></h2>
            <p className={styles.eraDesc} style={{ maxWidth: 720, margin: '0 auto 22px' }}>
              Marketplaces, agencies and OTC desks: send payment links with your order reference, get a signed webhook at every step, and let buyers pay by card or crypto. 0% for the buyer.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href="/business" className="btn btn-primary" style={{ padding: '12px 30px' }}>See the business offer</Link>
              <Link href="/try" className="btn btn-outline" style={{ padding: '12px 30px' }}>Try it with $1</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Why buy JOOB */}
      <section className={styles.section} id="why-joob">
        <div className={styles.container}>
          <div className={styles.sectionHead}>
            <span className={styles.sectionTag}>THE JOOB TOKEN</span>
            <h2 className={styles.sectionTitle}>Why buy JOOB?</h2>
          </div>

          <div className={styles.erasGrid}>
            {BENEFITS.map((b) => (
              <div key={b.num} className={`glass-panel ${styles.eraCard}`}>
                <div className={`${styles.eraNum} ${styles.textGradient}`}>{b.num}</div>
                <h3 className={styles.eraTitle}>{b.title}</h3>
                <p className={styles.eraDesc}>{b.desc}</p>
              </div>
            ))}
          </div>

          <p className={styles.factsLine}>
            1B fixed supply, no mint · Presale cap {fmtM(PRESALE_PCT)} JOOB · 20% at sale end, the rest over 180 days ·{' '}
            <Link href="/tokenomics" className="text-gradient font-bold hover:underline">Tokenomics →</Link>
          </p>
        </div>
      </section>

      {/* PerShare en exergue (15/12/2026) : deuxieme app de l'ecosysteme, meme token JOOB */}
      <section className={styles.section} id="pershare">
        <div className={styles.container}>
          <div className="glass-panel" style={{ border: '1px solid #22c55e', boxShadow: '0 0 40px rgba(34,197,94,0.12)', borderRadius: 20, padding: '36px 28px', display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
            <img src="/logos/pershare.svg" alt="PerShare logo" width={140} height={140} style={{ flex: '0 0 auto' }} />
            <div style={{ flex: '1 1 380px', maxWidth: 640, textAlign: 'left' }}>
              <span className={styles.sectionTag}>THE JOOB ECOSYSTEM</span>
              <h2 className={styles.sectionTitle} style={{ textAlign: 'left' }}>PerShare: <span className={styles.textGradient}>pool funds as a group</span></h2>
              <p className={styles.eraDesc} style={{ marginBottom: 18 }}>
                Our second app, live on BNB Chain. Up to 50 members fund one goal in USDT, and the money moves only when the group agrees. If the goal is not reached, everyone is refunded in full. Audited by SpyWolf, and JOOB is its token too.
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <a href="https://www.pershare.org/?utm_source=joobescrow&utm_campaign=home" target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ padding: '12px 30px' }}>Visit PerShare ↗</a>
                <Link href="/ecosystem" className="btn btn-outline" style={{ padding: '12px 30px' }}>The Joob ecosystem</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <HowToBuy />

      {/* FAQ */}
      <section className={styles.section} id="faq">
        <div className={styles.container}>
          <div className={styles.sectionHead}>
            <span className={styles.sectionTag}>QUESTIONS & ANSWERS</span>
            <h2 className={styles.sectionTitle}>Before you buy</h2>
          </div>

          <HomeFaq />
        </div>
      </section>

      {/* Final Conversion Banner */}
      <section className={styles.finalCtaSection}>
        <div className={styles.container}>
          <div className={`glass-panel ${styles.referralBanner} ${styles.finalCtaBanner}`}>
            <div className={styles.finalCtaText}>
              <h2 className={styles.refTitle}>
                Get JOOB at the current price.
              </h2>
              <p className={styles.refSub}>
                Try the full escrow cycle with $1 before you decide.{' '}
                <Link href="/try" className="text-gradient font-bold hover:underline">Try it with $1 →</Link>
              </p>
            </div>
            <div className={styles.finalCtaActions}>
              <Link href="/presale" className="btn btn-primary" style={{ padding: '14px 34px', fontSize: '1rem' }}>
                Join the Presale
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
