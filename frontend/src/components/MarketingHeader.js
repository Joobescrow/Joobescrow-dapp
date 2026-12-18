'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from '../app/(marketing)/marketing.module.css';
import PresaleNavButton from './PresaleNavButton';
import { TELEGRAM_URL, X_URL } from '../config/links';
import { useAppKit, useDisconnect } from '@reown/appkit/react';
import { useWeb3 } from '../context/Web3Context';

// Pages d'achat isolees : header reduit au logo et au wallet, sans menu.
export const FOCUS_PATHS = ['/presale'];
// Barre legere de verification sur /presale (04/12/2026) : l'investisseur verifie sans quitter le tunnel.
const FOCUS_LINKS = [
  { href: '/tokenomics', label: 'Tokenomics' },
  { href: '/security', label: 'Security' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/whitepaper', label: 'Whitepaper' },
  { href: '/faq', label: 'FAQ' },
];


// Menu court (revamp 03/12/2026, Leaderboard dans Learn le 07/12) : Learn + 1 lien, puis boutons Presale et Launch App.
// mobileOnly : visible seulement dans le menu mobile (Try $1 reste en CTA du hero sur ordinateur).
// Telegram et X ne sont plus dans l'en-tete ordinateur : pied de page et menu mobile.
const NAV = [
  { href: '/try', label: 'Try $1', hot: true, mobileOnly: true },
  { href: '/business', label: 'Business' },
  { href: '/security', label: 'Security' },
  { href: '/staking', label: 'Staking' },
  { href: '/ecosystem', label: 'Ecosystem' },
];

// Point lime : signale une page recente (ex. liste des laureats).
const NavDot = () => (
  <span aria-hidden="true" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: 3, background: '#a3e635', marginLeft: 6, verticalAlign: 'middle', boxShadow: '0 0 8px #a3e635' }} />
);

// Ordre de priorite pour un investisseur (03/12/2026).
export const LEARN = [
  { href: '/how-it-works', label: 'How it works' },
  { href: '/whitepaper', label: 'Whitepaper' },
  { href: '/tokenomics', label: 'Tokenomics' },
  { href: '/security#team', label: 'Team' },
  { href: '/roadmap', label: 'Roadmap' },
  { href: '/shipped', label: 'What we shipped' },
  { href: '/compare', label: 'Compare' },
  { href: '/guides', label: 'Guides' },
  { href: '/faq', label: 'FAQ' },
  { href: '/airdrop', label: 'Airdrop' },
  { href: '/leaderboard', label: 'Leaderboard' },
];

// Un menu ouvert est lie a la page ou il a ete ouvert : changer de page le ferme sans effet.
function usePageMenu() {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState(null);
  const setOpen = useCallback((v) => setOpenOn(v ? pathname : null), [pathname]);
  return [openOn === pathname, setOpen];
}

// Fermeture au clic exterieur et avec Echap.
function useDismiss(open, setOpen, ref) {
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen, ref]);
}

function LearnMenu() {
  const [open, setOpen] = usePageMenu();
  const ref = useRef(null);
  useDismiss(open, setOpen, ref);
  return (
    <div className={styles.learn} ref={ref}>
      <button
        type="button"
        className={`${styles.navLink} ${styles.learnBtn}`}
        aria-expanded={open}
        aria-controls="learn-menu"
        onClick={() => setOpen(!open)}
      >
        Learn <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id="learn-menu" className={styles.learnMenu}>
          {LEARN.map((l) => (
            <Link key={l.href} href={l.href} className={styles.learnItem} onClick={() => setOpen(false)}>{l.label}</Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MarketingHeader() {
  const [open, setOpen] = usePageMenu();
  const ref = useRef(null);
  useDismiss(open, setOpen, ref);
  const close = () => setOpen(false);
  const pathname = usePathname();
  const { account, connectWallet } = useWeb3();
  const { disconnect } = useDisconnect();
  const { open: openAccount } = useAppKit();

  if (FOCUS_PATHS.includes(pathname)) {
    return (
      <div className={styles.headerBar}>
      <header className={`${styles.header} ${styles.focusHeader}`} style={{ justifyContent: 'space-between' }}>
        <Link href="/" className={styles.logoContainer}>
          <img src="/logo.svg" alt="JoobEscrow Logo" className={styles.logoImg} />
          <span className={styles.logoText}>JoobEscrow</span>
        </Link>
        <nav className={styles.focusLinks} aria-label="Verify">
          {FOCUS_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={styles.navLink}>{l.label}</Link>
          ))}
        </nav>
        <div className={styles.navRight}>
          {account ? (
            <>
              <button type="button" onClick={() => openAccount()} className={`btn btn-outline ${styles.launchBtn}`} title="Open your wallet: balance, receive funds (QR code), networks">
                {account.slice(0, 6)}…{account.slice(-4)}
              </button>
              <button type="button" onClick={() => disconnect()} className={`btn btn-outline ${styles.launchBtn}`} aria-label="Disconnect wallet">
                Disconnect
              </button>
            </>
          ) : (
            <button type="button" onClick={connectWallet} className={`btn btn-primary ${styles.launchBtn}`}>
              Connect Wallet
            </button>
          )}
        </div>
      </header>
      </div>
    );
  }

  return (
    <div className={styles.headerBar}>
    <header className={styles.header} ref={ref}>
      <Link href="/" className={styles.logoContainer}>
        <img src="/logo.svg" alt="JoobEscrow Logo" className={styles.logoImg} />
        <span className={styles.logoText}>JoobEscrow</span>
      </Link>

      <nav className={styles.navCenter} aria-label="Main">
        <LearnMenu />
        {NAV.filter((n) => !n.mobileOnly).map((n) => (
          <Link key={n.href} href={n.href} className={styles.navLink}>{n.label}{n.dot && <NavDot />}</Link>
        ))}
      </nav>

      <div className={styles.navRight}>
        <PresaleNavButton />
        <Link href="/app" className={`btn ${styles.launchBtn} ${styles.launchApp}`}>
          Launch App
          <span className={styles.launchArrow} aria-hidden="true">→</span>
        </Link>
        <button
          type="button"
          className={styles.burger}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen(!open)}
        >
          <span aria-hidden="true">{open ? '✕' : '☰'}</span>
        </button>
      </div>

      {open && (
        <nav id="mobile-menu" className={styles.mobileMenu} aria-label="Mobile">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`${styles.mobileLink} ${n.hot ? styles.mobileLinkHot : ''}`} onClick={close}>{n.label}{n.dot && <NavDot />}</Link>
          ))}
          <span className={styles.mobileGroup}>Learn</span>
          {LEARN.map((l) => (
            <Link key={l.href} href={l.href} className={styles.mobileLink} onClick={close}>{l.label}</Link>
          ))}
          <div className={styles.mobileSocials}>
            <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={styles.mobileLink}>Telegram</a>
            <a href={X_URL} target="_blank" rel="noopener noreferrer" className={styles.mobileLink}>X</a>
          </div>
        </nav>
      )}
    </header>
    </div>
  );
}
