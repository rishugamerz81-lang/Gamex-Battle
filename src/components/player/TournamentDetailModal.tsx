import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  formatCurrency,
  getBannerImage,
  MatchResult,
  RoomCredentials,
  SCHEMA_LIMITS,
  Tournament,
  TournamentEntry,
  UserPrivate,
  UserPublic,
} from '../../types/gamex';

interface TournamentDetailModalProps {
  tournament: Tournament;
  userPublic: UserPublic;
  userPrivate: UserPrivate;
  existingEntry?: TournamentEntry;
  onClose: () => void;
  onJoined: () => void;
  onReportDispute: (tournamentId: string) => void;
}

export function TournamentDetailModal({
  tournament,
  userPublic,
  userPrivate,
  existingEntry,
  onClose,
  onJoined,
  onReportDispute,
}: TournamentDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'room' | 'winners'>('overview');
  const [teamName, setTeamName] = useState(
    tournament.mode === 'Solo' ? userPublic.ign : `${userPublic.ign} Squad`,
  );
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');

  const [roomCreds, setRoomCreds] = useState<RoomCredentials | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [copiedField, setCopiedField] = useState<'id' | 'pass' | null>(null);

  const [results, setResults] = useState<MatchResult[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);

  const totalBalance =
    (userPrivate.walletBalance || 0) +
    (userPrivate.winningBalance || 0) +
    (userPrivate.bonusBalance || 0);

  useEffect(() => {
    if (!existingEntry || activeTab !== 'room') return;
    let active = true;
    const loadRoom = async () => {
      setLoadingRoom(true);
      try {
        const snap = await getDoc(doc(db, 'tournaments', tournament.id, 'roomCredentials', 'info'));
        if (active && snap.exists()) {
          setRoomCreds(snap.data() as RoomCredentials);
        } else if (active) {
          setRoomCreds(null);
        }
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.GET,
          `tournaments/${tournament.id}/roomCredentials/info`,
        );
      } finally {
        if (active) setLoadingRoom(false);
      }
    };
    loadRoom();
    return () => {
      active = false;
    };
  }, [existingEntry, activeTab, tournament.id]);

  useEffect(() => {
    if (activeTab !== 'winners') return;
    let active = true;
    const loadResults = async () => {
      setLoadingResults(true);
      try {
        const q = query(
          collection(db, 'match_results'),
          where('tournamentId', '==', tournament.id),
          limit(20),
        );
        const snap = await getDocs(q);
        if (active) {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<MatchResult, 'id'>) }))
            .sort((a, b) => a.rank - b.rank);
          setResults(list);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'match_results');
      } finally {
        if (active) setLoadingResults(false);
      }
    };
    loadResults();
    return () => {
      active = false;
    };
  }, [activeTab, tournament.id]);

  const handleCopy = async (text: string, field: 'id' | 'pass') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleJoinTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    setJoinSuccess('');

    if (userPublic.banned) {
      setJoinError('Your account is currently suspended by FairPlay moderation.');
      return;
    }
    if (existingEntry) {
      setJoinError('You are already registered in this tournament.');
      return;
    }
    if (tournament.status !== 'upcoming') {
      setJoinError('Registrations are only open for upcoming tournaments.');
      return;
    }
    if (tournament.joinedSlots >= tournament.maxSlots) {
      setJoinError('All slots for this tournament are full.');
      return;
    }

    const fee = tournament.entryType === 'Free' ? 0 : tournament.entryFee;
    if (fee > totalBalance) {
      setJoinError(
        `Insufficient balance. Entry fee is ${formatCurrency(fee)}, available balance is ${formatCurrency(totalBalance)}. Add money in Wallet first.`,
      );
      return;
    }

    // Deduct priority: bonusBalance -> walletBalance -> winningBalance
    let rem = fee;
    let newBonus = userPrivate.bonusBalance || 0;
    let newWallet = userPrivate.walletBalance || 0;
    let newWinning = userPrivate.winningBalance || 0;

    const bonusUsed = Math.min(newBonus, rem);
    newBonus -= bonusUsed;
    rem -= bonusUsed;

    const walletUsed = Math.min(newWallet, rem);
    newWallet -= walletUsed;
    rem -= walletUsed;

    const winningUsed = Math.min(newWinning, rem);
    newWinning -= winningUsed;
    rem -= winningUsed;

    const cleanTeamName =
      tournament.mode === 'Solo'
        ? ''
        : teamName.trim().slice(0, SCHEMA_LIMITS.teamNameMax) || `${userPublic.ign} Team`;

    setJoining(true);
    try {
      const batch = writeBatch(db);
      const entryId = `${userPublic.uid}_${tournament.id}`;
      const nextSlot = tournament.joinedSlots + 1;

      batch.set(doc(db, 'entries', entryId), {
        uid: userPublic.uid,
        tournamentId: tournament.id,
        tournamentTitle: tournament.title.slice(0, 100),
        ign: userPublic.ign,
        ffUid: userPublic.ffUid,
        teamName: cleanTeamName,
        slotNumber: nextSlot,
        entryFeePaid: fee,
        status: 'confirmed',
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'tournaments', tournament.id), {
        joinedSlots: nextSlot,
        updatedAt: serverTimestamp(),
      });

      if (fee > 0) {
        batch.update(doc(db, 'users_private', userPublic.uid), {
          walletBalance: newWallet,
          winningBalance: newWinning,
          bonusBalance: newBonus,
          updatedAt: serverTimestamp(),
        });

        const txId = `entry_${userPublic.uid}_${tournament.id}`.slice(0, 120);
        batch.set(doc(db, 'transactions', txId), {
          uid: userPublic.uid,
          playerIgn: userPublic.ign,
          type: 'entry_fee',
          amount: fee,
          status: 'completed',
          reference: tournament.id,
          upiId: '',
          note: `Entry fee for ${tournament.title}`.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setJoinSuccess(`Slot #${nextSlot} confirmed! Check Room ID & Password tab before match start.`);
      onJoined();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `entries/${userPublic.uid}_${tournament.id}`);
    } finally {
      setJoining(false);
    }
  };

  const fillPercent = Math.min(100, Math.round((tournament.joinedSlots / tournament.maxSlots) * 100));

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#131720] border border-white/10 rounded-2xl max-w-2xl w-full overflow-hidden my-auto">
        {/* Banner Header */}
        <div className="relative h-44 sm:h-52 overflow-hidden">
          <img
            src={getBannerImage(tournament.bannerKey)}
            alt={tournament.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#131720] via-[#131720]/50 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tournament details"
            className="absolute top-3 right-3 w-10 h-10 rounded-xl bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-5 right-5 space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-medium text-orange-400 uppercase">{tournament.status}</span>
              <span aria-hidden="true">·</span>
              <span>{tournament.mode}</span>
              <span aria-hidden="true">·</span>
              <span>{tournament.gameType}</span>
              <span aria-hidden="true">·</span>
              <span>{tournament.mapName}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {tournament.title}
            </h2>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="px-5 pt-3 border-b border-white/10 flex items-center gap-6 text-sm">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`pb-3 font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-orange-500 text-white'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Overview & Join
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('room')}
            className={`pb-3 font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'room'
                ? 'border-orange-500 text-white'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Room ID & Password
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('winners')}
            className={`pb-3 font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'winners'
                ? 'border-orange-500 text-white'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Winner List
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[65vh] overflow-y-auto">
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-slate-400">Prize Pool</div>
                  <div className="font-mono-num text-lg font-bold text-amber-400 mt-0.5">
                    {formatCurrency(tournament.prizePool)}
                  </div>
                </div>
                <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-slate-400">Per Kill</div>
                  <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                    {formatCurrency(tournament.perKillReward)}
                  </div>
                </div>
                <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-slate-400">Entry Fee</div>
                  <div className="font-mono-num text-lg font-bold text-emerald-400 mt-0.5">
                    {tournament.entryType === 'Free' ? 'FREE' : formatCurrency(tournament.entryFee)}
                  </div>
                </div>
                <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-slate-400">Schedule</div>
                  <div className="text-xs font-semibold text-white mt-1 leading-snug">
                    {tournament.startTime}
                  </div>
                </div>
              </div>

              {/* Slot progress */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Registered Slots ({tournament.scheduleType})
                  </span>
                  <span className="font-mono-num font-semibold text-white">
                    {tournament.joinedSlots} / {tournament.maxSlots}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-orange-500 rounded-full transition-all"
                    style={{ width: `${fillPercent}%` }}
                  />
                </div>
              </div>

              {/* Rules */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-orange-400" />
                  Match Rules & Anti-Cheat Notice
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-[#0B0D11] border border-white/10 rounded-xl p-3.5">
                  {tournament.rules || 'Standard GAME X BATTLE FairPlay rules apply. No emulators or third-party scripts.'}
                </p>
              </div>

              {joinError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{joinError}</span>
                </div>
              )}

              {joinSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{joinSuccess}</span>
                </div>
              )}

              {existingEntry ? (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-emerald-300">
                      Registered · Slot #{existingEntry.slotNumber}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      IGN: {existingEntry.ign} · UID: {existingEntry.ffUid}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('room')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      View Room ID
                    </button>
                    <button
                      type="button"
                      onClick={() => onReportDispute(tournament.id)}
                      className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Report Dispute
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleJoinTournament} className="space-y-3 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Joining as <strong className="text-white">{userPublic.ign}</strong> (UID:{' '}
                      <span className="font-mono-num">{userPublic.ffUid}</span>)
                    </span>
                    <span className="font-mono-num">
                      Wallet: <strong className="text-white">{formatCurrency(totalBalance)}</strong>
                    </span>
                  </div>

                  {tournament.mode !== 'Solo' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        {tournament.mode} Team Name
                      </label>
                      <input
                        type="text"
                        required
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        maxLength={SCHEMA_LIMITS.teamNameMax}
                        placeholder={`Enter your ${tournament.mode} team name`}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      joining ||
                      tournament.status !== 'upcoming' ||
                      tournament.joinedSlots >= tournament.maxSlots
                    }
                    className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {joining
                      ? 'Confirming Slot...'
                      : tournament.status !== 'upcoming'
                        ? `Match is ${tournament.status}`
                        : tournament.joinedSlots >= tournament.maxSlots
                          ? 'Tournament Full'
                          : tournament.entryType === 'Free'
                            ? 'Join Tournament Free'
                            : `Join Now (${formatCurrency(tournament.entryFee)})`}
                  </button>
                </form>
              )}
            </>
          )}

          {activeTab === 'room' && (
            <div className="space-y-4">
              {!existingEntry ? (
                <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-6 text-center space-y-2.5">
                  <Lock className="w-8 h-8 text-slate-500 mx-auto" />
                  <h3 className="text-base font-semibold text-white">Room Credentials Locked</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Only registered players in this tournament can access the Custom Room ID & Password. Join the match to unlock access.
                  </p>
                </div>
              ) : loadingRoom ? (
                <div className="p-6 text-center text-sm text-slate-400">Loading room credentials...</div>
              ) : !roomCreds ? (
                <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-6 text-center space-y-2">
                  <KeyRound className="w-8 h-8 text-orange-400 mx-auto" />
                  <h3 className="text-base font-semibold text-white">Waiting for Room Release</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Admin will upload the Custom Room ID & Password here 10–15 minutes before{' '}
                    <span className="text-slate-200">{tournament.startTime}</span>.
                  </p>
                </div>
              ) : (
                <div className="bg-[#0B0D11] border border-orange-500/30 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-orange-400">
                      Custom Room Credentials Live
                    </span>
                    <span className="text-xs text-slate-400">Slot #{existingEntry.slotNumber}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-[#131720] border border-white/10 rounded-xl p-3.5 flex items-center justify-between">
                      <div>
                        <div className="text-xs text-slate-400">Room ID</div>
                        <div className="font-mono-num text-lg font-bold text-white">
                          {roomCreds.roomId}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(roomCreds.roomId, 'id')}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                        aria-label="Copy Room ID"
                      >
                        {copiedField === 'id' ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <div className="bg-[#131720] border border-white/10 rounded-xl p-3.5 flex items-center justify-between">
                      <div>
                        <div className="text-xs text-slate-400">Password</div>
                        <div className="font-mono-num text-lg font-bold text-white">
                          {roomCreds.roomPassword}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(roomCreds.roomPassword, 'pass')}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                        aria-label="Copy Room Password"
                      >
                        {copiedField === 'pass' ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  {roomCreds.releaseNote && (
                    <p className="text-xs text-slate-300">{roomCreds.releaseNote}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'winners' && (
            <div className="space-y-3">
              {loadingResults ? (
                <div className="p-6 text-center text-sm text-slate-400">Loading match results...</div>
              ) : results.length === 0 ? (
                <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-6 text-center space-y-2">
                  <Trophy className="w-8 h-8 text-slate-500 mx-auto" />
                  <h3 className="text-base font-semibold text-white">Results Pending</h3>
                  <p className="text-xs text-slate-400">
                    Official verified placements and prize payouts will appear here after match completion.
                  </p>
                </div>
              ) : (
                <div className="border border-white/10 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-2.5 px-4 font-medium">Rank</th>
                        <th className="py-2.5 px-4 font-medium">Player / Squad</th>
                        <th className="py-2.5 px-4 font-medium text-right">Kills</th>
                        <th className="py-2.5 px-4 font-medium text-right">Prize</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {results.map((r) => (
                        <tr key={r.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-4 font-mono-num font-bold text-amber-400">
                            #{r.rank}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-white">{r.winnerIgn}</td>
                          <td className="py-2.5 px-4 font-mono-num text-right text-slate-300">
                            {r.kills}
                          </td>
                          <td className="py-2.5 px-4 font-mono-num text-right font-semibold text-emerald-400">
                            {formatCurrency(r.prizeAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
