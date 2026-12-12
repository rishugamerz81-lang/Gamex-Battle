import React, { useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, CheckCircle2, Wallet } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  AppSettings,
  formatCurrency,
  SCHEMA_LIMITS,
  UserPrivate,
  UserPublic,
  WalletTransaction,
} from '../../types/gamex';

interface WalletViewProps {
  userPublic: UserPublic;
  userPrivate: UserPrivate;
  transactions: WalletTransaction[];
  settings: AppSettings;
  onRefresh: () => void;
}

export function WalletView({
  userPublic,
  userPrivate,
  transactions,
  settings,
  onRefresh,
}: WalletViewProps) {
  const [actionTab, setActionTab] = useState<'add' | 'withdraw'>('add');
  const [depositAmount, setDepositAmount] = useState('100');
  const [depositRef, setDepositRef] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('100');
  const [withdrawUpi, setWithdrawUpi] = useState(userPrivate.upiId || '');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const totalBalance =
    (userPrivate.walletBalance || 0) +
    (userPrivate.winningBalance || 0) +
    (userPrivate.bonusBalance || 0);

  const handleAddMoneyRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const amt = Number(depositAmount);
    if (!Number.isFinite(amt) || amt < settings.minDeposit) {
      setErrorMsg(`Minimum deposit amount is ${formatCurrency(settings.minDeposit)}.`);
      return;
    }
    if (!depositRef.trim() || depositRef.trim().length < 4) {
      setErrorMsg('Please enter a valid UPI Transaction ID / UTR reference.');
      return;
    }

    setSubmitting(true);
    try {
      const batch = writeBatch(db);
      const txId = `dep_${userPublic.uid}_${Date.now()}`.slice(0, 120);
      batch.set(doc(db, 'transactions', txId), {
        uid: userPublic.uid,
        playerIgn: userPublic.ign,
        type: 'deposit',
        amount: amt,
        status: 'pending',
        reference: depositRef.trim().slice(0, 100),
        upiId: userPrivate.upiId || '',
        note: 'Player deposit request via UPI',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setDepositRef('');
      setSuccessMsg(
        `Deposit request for ${formatCurrency(amt)} submitted! Admin verification will credit your deposit wallet shortly.`,
      );
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'transactions');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const amt = Number(withdrawAmount);
    if (!Number.isFinite(amt) || amt < settings.minWithdrawal) {
      setErrorMsg(`Minimum withdrawal amount is ${formatCurrency(settings.minWithdrawal)}.`);
      return;
    }
    if (amt > (userPrivate.winningBalance || 0)) {
      setErrorMsg(
        `Insufficient Winning Balance (${formatCurrency(userPrivate.winningBalance)}). Only match winnings can be withdrawn.`,
      );
      return;
    }
    const cleanUpi = withdrawUpi.trim().slice(0, SCHEMA_LIMITS.upiIdMax);
    if (!cleanUpi.includes('@')) {
      setErrorMsg('Please enter a valid UPI ID (e.g. name@oksbi).');
      return;
    }

    setSubmitting(true);
    try {
      const batch = writeBatch(db);
      const txId = `wd_${userPublic.uid}_${Date.now()}`.slice(0, 120);
      batch.update(doc(db, 'users_private', userPublic.uid), {
        walletBalance: userPrivate.walletBalance || 0,
        winningBalance: (userPrivate.winningBalance || 0) - amt,
        bonusBalance: userPrivate.bonusBalance || 0,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'transactions', txId), {
        uid: userPublic.uid,
        playerIgn: userPublic.ign,
        type: 'withdrawal',
        amount: amt,
        status: 'pending',
        reference: `UPI_${Date.now()}`,
        upiId: cleanUpi,
        note: 'Player winning withdrawal request',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setSuccessMsg(
        `Withdrawal request for ${formatCurrency(amt)} to ${cleanUpi} submitted for Admin approval.`,
      );
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'transactions');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Wallet & Payouts</h1>
        <p className="text-sm text-slate-400">
          Add entry funds, withdraw tournament winnings via UPI, and review transaction history.
        </p>
      </div>

      {/* Balance KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#131720] border border-orange-500/30 rounded-2xl p-5 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-orange-400" />
            Total Available Balance
          </div>
          <div className="font-mono-num text-3xl font-bold text-white">
            {formatCurrency(totalBalance)}
          </div>
        </div>
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-1">
          <div className="text-xs text-slate-400">Deposit Cash</div>
          <div className="font-mono-num text-2xl font-bold text-white">
            {formatCurrency(userPrivate.walletBalance)}
          </div>
        </div>
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-1">
          <div className="text-xs text-slate-400">Withdrawable Winnings</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-400">
            {formatCurrency(userPrivate.winningBalance)}
          </div>
        </div>
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-1">
          <div className="text-xs text-slate-400">Bonus Cash</div>
          <div className="font-mono-num text-2xl font-bold text-amber-400">
            {formatCurrency(userPrivate.bonusBalance)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Money / Withdraw Request Form */}
        <div className="lg:col-span-5 bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0D11] border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setActionTab('add');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                actionTab === 'add' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              Add Money
            </button>
            <button
              type="button"
              onClick={() => {
                setActionTab('withdraw');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                actionTab === 'withdraw'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              Withdraw
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {actionTab === 'add' ? (
            <form onSubmit={handleAddMoneyRequest} className="space-y-4">
              <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-3.5 text-xs text-slate-300 space-y-1">
                <div className="font-semibold text-white">Official Arena UPI Handle</div>
                <div className="font-mono-num text-orange-400">gamexbattle.arena@upi</div>
                <div className="text-slate-400">
                  Pay via any UPI app and submit your 12-digit UTR / Reference below (Min{' '}
                  {formatCurrency(settings.minDeposit)}).
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Amount (INR)
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {['50', '100', '250', '500'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDepositAmount(preset)}
                      className={`py-1.5 rounded-lg text-xs font-mono-num border transition-colors cursor-pointer ${
                        depositAmount === preset
                          ? 'bg-orange-600/20 border-orange-500 text-orange-300'
                          : 'bg-[#0B0D11] border-white/10 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      ₹{preset}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={settings.minDeposit}
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  UPI Reference / UTR Number
                </label>
                <input
                  type="text"
                  required
                  value={depositRef}
                  onChange={(e) => setDepositRef(e.target.value)}
                  placeholder="e.g. 431209876543"
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting Request...' : 'Submit Add Money Request'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleWithdrawRequest} className="space-y-4">
              <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-3.5 text-xs text-slate-300">
                Withdrawable winnings:{' '}
                <strong className="font-mono-num text-emerald-400">
                  {formatCurrency(userPrivate.winningBalance)}
                </strong>{' '}
                · Minimum payout: {formatCurrency(settings.minWithdrawal)}.
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Withdraw Amount (INR)
                </label>
                <input
                  type="number"
                  min={settings.minWithdrawal}
                  required
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Your UPI ID
                </label>
                <input
                  type="text"
                  required
                  value={withdrawUpi}
                  onChange={(e) => setWithdrawUpi(e.target.value)}
                  placeholder="yourname@okaxis"
                  maxLength={SCHEMA_LIMITS.upiIdMax}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Request Withdrawal'}
              </button>
            </form>
          )}
        </div>

        {/* Transaction History */}
        <div className="lg:col-span-7 bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white">Transaction History</h2>
            <span className="text-xs text-slate-400 font-mono-num">
              {transactions.length} records
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No wallet transactions yet. Join a tournament or request a deposit to view your ledger.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-3 px-4 font-medium">Type & Note</th>
                    <th className="py-3 px-4 font-medium">Reference</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {transactions.map((tx) => {
                    const isCredit =
                      tx.type === 'deposit' ||
                      tx.type === 'prize_win' ||
                      tx.type === 'admin_credit' ||
                      tx.type === 'refund';
                    const statusCls =
                      tx.status === 'approved' || tx.status === 'completed'
                        ? 'text-emerald-400'
                        : tx.status === 'rejected'
                          ? 'text-red-400'
                          : 'text-amber-400';

                    return (
                      <tr key={tx.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4">
                          <div className="font-medium text-white capitalize">
                            {tx.type.replace('_', ' ')}
                          </div>
                          <div className="text-xs text-slate-400 truncate max-w-[220px]">
                            {tx.note || tx.upiId || 'Arena transaction'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-300">
                          {tx.reference || '—'}
                        </td>
                        <td className={`py-3 px-4 text-xs font-semibold capitalize ${statusCls}`}>
                          {tx.status}
                        </td>
                        <td
                          className={`py-3 px-4 font-mono-num font-semibold text-right ${
                            isCredit ? 'text-emerald-400' : 'text-slate-200'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
