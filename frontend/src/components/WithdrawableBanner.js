'use client';

// Bandeau global dans l'app : affiche les fonds prets a etre retires sur n'importe quel
// contrat escrow de la config (payants + demo, USDT + USDC) et permet le retrait en un clic.
import { useCallback, useEffect, useState } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { useToast } from '../context/ToastContext';
import { WITHDRAW_BANNER_ENABLED } from '../config/withdrawable';
import {
  WITHDRAWABLE_UPDATED_EVENT,
  executeWithdraw,
  formatWithdrawableAmount,
  formatWithdrawableSummary,
  readWithdrawable,
} from '../lib/withdrawable';
import { isUserRejection, walletErrorMessage } from '../lib/walletErrors';

export default function WithdrawableBanner() {
  const { account, provider, readProvider, signer, ensureCorrectChain } = useWeb3();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  const load = useCallback(async ({ force = false } = {}) => {
    const reader = readProvider || provider;
    if (!WITHDRAW_BANNER_ENABLED || !account || !reader) {
      setData(null);
      return;
    }
    try {
      const res = await readWithdrawable(reader, account, { force });
      setData(res);
    } catch (err) {
      console.error('[WithdrawableBanner]', err);
    }
  }, [account, readProvider, provider]);

  useEffect(() => {
    if (!WITHDRAW_BANNER_ENABLED || !account) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setData(null);
      return undefined;
    }
    let alive = true;
    const reader = readProvider || provider;
    if (reader) {
      readWithdrawable(reader, account)
        .then((res) => { if (alive) setData(res); })
        .catch((err) => console.error('[WithdrawableBanner]', err));
    }
    const onUpdated = (e) => {
      const target = e?.detail?.address;
      if (!target || target.toLowerCase() === account.toLowerCase()) {
        load({ force: true });
      }
    };
    window.addEventListener(WITHDRAWABLE_UPDATED_EVENT, onUpdated);
    return () => {
      alive = false;
      window.removeEventListener(WITHDRAWABLE_UPDATED_EVENT, onUpdated);
    };
  }, [account, readProvider, provider, load]);

  if (!WITHDRAW_BANNER_ENABLED || !account || !data?.hasAny) return null;

  const handleWithdraw = async (item) => {
    if (!signer || busyKey) return;
    setBusyKey(item.key);
    try {
      showToast('success', 'Confirm withdrawal in your wallet...');
      await executeWithdraw({
        signer,
        ensureCorrectChain,
        contractAddr: item.contract,
        sym: item.sym,
        account,
      });
      showToast('success', `${formatWithdrawableAmount(item.amountWei)} ${item.sym} withdrawn to your wallet.`);
      await load({ force: true });
    } catch (err) {
      console.error('[WithdrawableBanner withdraw]', err);
      if (!isUserRejection(err)) {
        showToast('error', `Withdrawal failed: ${walletErrorMessage(err)}`);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const summary = formatWithdrawableSummary(data.totalsBySym);

  return (
    <div className="withdrawable-banner" role="status" aria-live="polite">
      <div className="withdrawable-banner-text">
        <span className="withdrawable-banner-dot" aria-hidden="true" />
        <span>
          You have <strong className="tabular-nums">{summary}</strong> ready to withdraw
        </span>
      </div>
      <div className="withdrawable-banner-actions">
        {data.items.map((item) => (
          <button
            key={item.key}
            type="button"
            className="btn btn-app-primary withdrawable-banner-btn tabular-nums"
            disabled={!signer || Boolean(busyKey)}
            onClick={() => handleWithdraw(item)}
          >
            {busyKey === item.key
              ? 'Withdrawing...'
              : data.items.length === 1
                ? 'Withdraw'
                : `Withdraw ${formatWithdrawableAmount(item.amountWei)} ${item.sym}`}
          </button>
        ))}
      </div>
    </div>
  );
}
