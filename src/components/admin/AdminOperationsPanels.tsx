import React, { useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Ban,
  Check,
  CheckCircle2,
  Edit3,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  BannerKey,
  EntryType,
  formatCurrency,
  GameType,
  MapName,
  ScheduleType,
  Tournament,
  TournamentEntry,
  TournamentMode,
  TournamentStatus,
  UserPrivate,
  UserPublic,
  WalletTransaction,
} from '../../types/gamex';

interface AdminTournamentsPanelProps {
  adminUid: string;
  tournaments: Tournament[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

export function AdminTournamentsPanel({
  adminUid,
  tournaments,
  onRefresh,
  onNotify,
}: AdminTournamentsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<TournamentMode>('Squad');
  const [gameType, setGameType] = useState<GameType>('Battle Royale');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('Daily');
  const [entryType, setEntryType] = useState<EntryType>('Paid');
  const [entryFee, setEntryFee] = useState('30');
  const [prizePool, setPrizePool] = useState('2500');
  const [perKillReward, setPerKillReward] = useState('20');
  const [mapName, setMapName] = useState<MapName>('Bermuda');
  const [maxSlots, setMaxSlots] = useState('48');
  const [startTime, setStartTime] = useState('Today, 08:30 PM IST');
  const [status, setStatus] = useState<TournamentStatus>('upcoming');
  const [bannerKey, setBannerKey] = useState<BannerKey>('battle_royale');
  const [rules, setRules] = useState(
    'Mobile devices only. No emulators or third-party scripts. Join 10 minutes before match time.',
  );
  const [saving, setSaving] = useState(false);

  // Room ID/Password modal state
  const [roomTarget, setRoomTarget] = useState<Tournament | null>(null);
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [releaseNote, setReleaseNote] = useState('Join slot on time. Room starts sharply.');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setMode('Squad');
    setGameType('Battle Royale');
    setScheduleType('Daily');
    setEntryType('Paid');
    setEntryFee('30');
    setPrizePool('2500');
    setPerKillReward('20');
    setMapName('Bermuda');
    setMaxSlots('48');
    setStartTime('Today, 08:30 PM IST');
    setStatus('upcoming');
    setBannerKey('battle_royale');
  };

  const startEdit = (t: Tournament) => {
    setEditingId(t.id);
    setTitle(t.title);
    setMode(t.mode);
    setGameType(t.gameType);
    setScheduleType(t.scheduleType);
    setEntryType(t.entryType);
    setEntryFee(String(t.entryFee));
    setPrizePool(String(t.prizePool));
    setPerKillReward(String(t.perKillReward));
    setMapName(t.mapName);
    setMaxSlots(String(t.maxSlots));
    setStartTime(t.startTime);
    setStatus(t.status);
    setBannerKey(t.bannerKey);
    setRules(t.rules);
  };

  const handleSaveTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return;
    setSaving(true);
    try {
      const targetId = editingId || `tour_${Date.now()}`;
      const existing = tournaments.find((t) => t.id === editingId);
      const payload = {
        title: title.trim().slice(0, 80),
        mode,
        gameType,
        scheduleType,
        entryType,
        entryFee: entryType === 'Free' ? 0 : Math.max(0, Number(entryFee) || 0),
        prizePool: Math.max(0, Number(prizePool) || 0),
        perKillReward: Math.max(0, Number(perKillReward) || 0),
        mapName,
        maxSlots: Math.min(100, Math.max(2, Number(maxSlots) || 48)),
        joinedSlots: existing ? existing.joinedSlots : 0,
        startTime: startTime.trim().slice(0, 64),
        status,
        rules: rules.trim().slice(0, 1000),
        bannerKey,
        createdBy: existing?.createdBy || adminUid,
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'tournaments', targetId), payload);
      onNotify(editingId ? 'Tournament updated.' : 'New tournament created.');
      resetForm();
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tournaments');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'tournaments', id));
      onNotify('Tournament deleted.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `tournaments/${id}`);
    }
  };

  const handleUploadRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomTarget || !roomId.trim() || !roomPassword.trim()) return;
    try {
      await setDoc(doc(db, 'tournaments', roomTarget.id, 'roomCredentials', 'info'), {
        roomId: roomId.trim().slice(0, 40),
        roomPassword: roomPassword.trim().slice(0, 40),
        releaseNote: releaseNote.trim().slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      onNotify(`Room ID & Password published for ${roomTarget.title}.`);
      setRoomTarget(null);
      setRoomId('');
      setRoomPassword('');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `tournaments/${roomTarget.id}/roomCredentials/info`,
      );
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveTournament}
        className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-orange-400" />
            {editingId ? 'Edit Tournament' : 'Create Tournament'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Tournament Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Bermuda Squad Night Cup"
              maxLength={80}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as TournamentMode)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="Solo">Solo</option>
              <option value="Duo">Duo</option>
              <option value="Squad">Squad</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Format</label>
            <select
              value={gameType}
              onChange={(e) => setGameType(e.target.value as GameType)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="Battle Royale">Battle Royale</option>
              <option value="Clash Squad">Clash Squad</option>
              <option value="Custom Room">Custom Room</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Schedule Type</label>
            <select
              value={scheduleType}
              onChange={(e) => setScheduleType(e.target.value as ScheduleType)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Special">Special</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Entry Type</label>
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as EntryType)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="Free">Free</option>
              <option value="Paid">Paid</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Entry Fee (INR)</label>
            <input
              type="number"
              min={0}
              disabled={entryType === 'Free'}
              value={entryType === 'Free' ? '0' : entryFee}
              onChange={(e) => setEntryFee(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Prize Pool (INR)</label>
            <input
              type="number"
              min={0}
              value={prizePool}
              onChange={(e) => setPrizePool(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Per Kill (INR)</label>
            <input
              type="number"
              min={0}
              value={perKillReward}
              onChange={(e) => setPerKillReward(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Map</label>
            <select
              value={mapName}
              onChange={(e) => setMapName(e.target.value as MapName)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="Bermuda">Bermuda</option>
              <option value="Purgatory">Purgatory</option>
              <option value="Kalahari">Kalahari</option>
              <option value="Alpine">Alpine</option>
              <option value="NexTerra">NexTerra</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Max Slots</label>
            <input
              type="number"
              min={2}
              max={100}
              value={maxSlots}
              onChange={(e) => setMaxSlots(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TournamentStatus)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="upcoming">Upcoming</option>
              <option value="live">Live</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Match Schedule Time</label>
            <input
              type="text"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              maxLength={64}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Banner Artwork</label>
            <select
              value={bannerKey}
              onChange={(e) => setBannerKey(e.target.value as BannerKey)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="battle_royale">Battle Royale Ridge</option>
              <option value="clash_squad">Clash Squad Arena</option>
              <option value="weekly_championship">Weekly Championship Stage</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs text-slate-400 mb-1">Match Rules</label>
            <textarea
              rows={2}
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              maxLength={1000}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : editingId ? 'Update Tournament' : 'Publish Tournament'}
        </button>
      </form>

      {/* Tournaments Table */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-display text-xl font-bold text-white">All Tournaments</h3>
          <span className="text-xs text-slate-400 font-mono-num">{tournaments.length} total</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 px-4 font-medium">Tournament</th>
                <th className="py-3 px-4 font-medium">Format</th>
                <th className="py-3 px-4 font-medium">Slots</th>
                <th className="py-3 px-4 font-medium">Prize / Fee</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {tournaments.map((t) => (
                <tr key={t.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <div className="font-medium text-white">{t.title}</div>
                    <div className="text-xs text-slate-400">{t.startTime}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-300">
                    {t.mode} · {t.gameType} · {t.mapName}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-xs text-slate-200">
                    {t.joinedSlots}/{t.maxSlots}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-xs">
                    <span className="text-amber-400">{formatCurrency(t.prizePool)}</span>
                    <span className="text-slate-500"> / </span>
                    <span className="text-slate-300">
                      {t.entryType === 'Free' ? 'Free' : formatCurrency(t.entryFee)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold capitalize text-slate-200">
                    {t.status}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRoomTarget(t)}
                        title="Upload Room ID & Password"
                        className="px-2.5 py-1.5 rounded-lg bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Room
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        title="Edit Tournament"
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t.id)}
                        title="Delete Tournament"
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Room ID & Password Modal */}
      {roomTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleUploadRoom}
            className="bg-[#131720] border border-white/10 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">
                Upload Room ID & Password
              </h3>
              <button
                type="button"
                onClick={() => setRoomTarget(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Target: <strong className="text-white">{roomTarget.title}</strong>. Only joined players will be able to view these credentials.
            </p>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Custom Room ID</label>
              <input
                type="text"
                required
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="e.g. 98421055"
                maxLength={40}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Room Password</label>
              <input
                type="text"
                required
                value={roomPassword}
                onChange={(e) => setRoomPassword(e.target.value)}
                placeholder="e.g. GX2026"
                maxLength={40}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Lobby Note</label>
              <input
                type="text"
                value={releaseNote}
                onChange={(e) => setReleaseNote(e.target.value)}
                maxLength={200}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold cursor-pointer"
            >
              Publish Room Credentials
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

interface AdminPlayersAndWalletPanelProps {
  adminUid: string;
  usersPublic: UserPublic[];
  usersPrivate: UserPrivate[];
  transactions: WalletTransaction[];
  entries: TournamentEntry[];
  tournaments: Tournament[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

export function AdminResultsAndEntriesPanel({
  usersPublic,
  usersPrivate,
  entries,
  tournaments,
  onRefresh,
  onNotify,
}: Omit<AdminPlayersAndWalletPanelProps, 'adminUid' | 'transactions'>) {
  const [selectedTourId, setSelectedTourId] = useState(tournaments[0]?.id || '');
  const [winnerUid, setWinnerUid] = useState('');
  const [rank, setRank] = useState('1');
  const [kills, setKills] = useState('5');
  const [prizeAmount, setPrizeAmount] = useState('500');
  const [saving, setSaving] = useState(false);

  const filteredEntries = selectedTourId
    ? entries.filter((e) => e.tournamentId === selectedTourId)
    : entries;

  const handlePublishResult = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = tournaments.find((item) => item.id === selectedTourId);
    const playerPub = usersPublic.find((u) => u.uid === winnerUid);
    const playerPriv = usersPrivate.find((u) => u.uid === winnerUid);
    if (!t || !playerPub) return;

    const amt = Math.max(0, Number(prizeAmount) || 0);
    const killCount = Math.max(0, Number(kills) || 0);
    const rankNum = Math.min(10, Math.max(1, Number(rank) || 1));

    setSaving(true);
    try {
      const batch = writeBatch(db);
      const resultId = `res_${t.id}_${playerPub.uid}_${Date.now()}`.slice(0, 120);
      batch.set(doc(db, 'match_results', resultId), {
        tournamentId: t.id,
        tournamentTitle: t.title.slice(0, 100),
        winnerUid: playerPub.uid,
        winnerIgn: playerPub.ign,
        rank: rankNum,
        kills: killCount,
        prizeAmount: amt,
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users_public', playerPub.uid), {
        wins: playerPub.wins + (rankNum === 1 ? 1 : 0),
        kills: playerPub.kills + killCount,
        matchesPlayed: playerPub.matchesPlayed + 1,
        totalEarned: playerPub.totalEarned + amt,
        updatedAt: serverTimestamp(),
      });

      if (playerPriv && amt > 0) {
        batch.update(doc(db, 'users_private', playerPriv.uid), {
          winningBalance: (playerPriv.winningBalance || 0) + amt,
          updatedAt: serverTimestamp(),
        });
        const txId = `win_${t.id}_${playerPub.uid}_${Date.now()}`.slice(0, 120);
        batch.set(doc(db, 'transactions', txId), {
          uid: playerPub.uid,
          playerIgn: playerPub.ign,
          type: 'prize_win',
          amount: amt,
          status: 'completed',
          reference: t.id,
          upiId: playerPriv.upiId || '',
          note: `Rank #${rankNum} prize in ${t.title}`.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      onNotify(`Published #${rankNum} winner ${playerPub.ign} & credited ${formatCurrency(amt)}.`);
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'match_results');
    } finally {
      setSaving(false);
    }
  };

  const handleEntryStatus = async (
    entry: TournamentEntry,
    nextStatus: 'confirmed' | 'disqualified' | 'refunded',
  ) => {
    try {
      await updateDoc(doc(db, 'entries', entry.id), { status: nextStatus });
      onNotify(`Entry ${entry.ign} marked ${nextStatus}.`);
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `entries/${entry.id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Winning Results */}
      <form
        onSubmit={handlePublishResult}
        className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-400" />
          Add Winning Results & Credit Prize
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Tournament</label>
            <select
              required
              value={selectedTourId}
              onChange={(e) => setSelectedTourId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="">Select tournament...</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Winning Player</label>
            <select
              required
              value={winnerUid}
              onChange={(e) => setWinnerUid(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
            >
              <option value="">Select player...</option>
              {usersPublic.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.ign} ({u.ffUid})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Rank / Kills</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                max={10}
                value={rank}
                onChange={(e) => setRank(e.target.value)}
                placeholder="Rank"
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
              />
              <input
                type="number"
                min={0}
                value={kills}
                onChange={(e) => setKills(e.target.value)}
                placeholder="Kills"
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Prize (INR)</label>
            <input
              type="number"
              min={0}
              value={prizeAmount}
              onChange={(e) => setPrizeAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Publishing...' : 'Publish Result & Credit Wallet'}
        </button>
      </form>

      {/* Manage Entries */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-bold text-white">Manage Tournament Entries</h3>
          <span className="text-xs text-slate-400 font-mono-num">
            {filteredEntries.length} entries shown
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 px-4 font-medium">Slot</th>
                <th className="py-3 px-4 font-medium">Player IGN / UID</th>
                <th className="py-3 px-4 font-medium">Tournament</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredEntries.map((entry) => (
                <tr key={entry.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 font-mono-num font-bold text-orange-400">
                    #{entry.slotNumber}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-white">{entry.ign}</div>
                    <div className="text-xs text-slate-400 font-mono-num">UID {entry.ffUid}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-300">{entry.tournamentTitle}</td>
                  <td className="py-3 px-4 text-xs font-semibold capitalize text-slate-200">
                    {entry.status}
                  </td>
                  <td className="py-3 px-4 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => handleEntryStatus(entry, 'confirmed')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEntryStatus(entry, 'disqualified')}
                      className="px-2.5 py-1 rounded-lg bg-red-500/10 text-red-400 text-xs cursor-pointer"
                    >
                      Disqualify
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminPlayersAndFinancePanel({
  adminUid,
  usersPublic,
  usersPrivate,
  transactions,
  onRefresh,
  onNotify,
}: Omit<AdminPlayersAndWalletPanelProps, 'entries' | 'tournaments'>) {
  const [search, setSearch] = useState('');
  const [walletUid, setWalletUid] = useState('');
  const [walletDelta, setWalletDelta] = useState('100');
  const [walletAction, setWalletAction] = useState<'credit' | 'debit'>('credit');
  const [walletNote, setWalletNote] = useState('Admin balance adjustment');

  const privByUid = Object.fromEntries(usersPrivate.map((u) => [u.uid, u]));
  const filteredPlayers = usersPublic.filter(
    (u) =>
      u.ign.toLowerCase().includes(search.toLowerCase()) ||
      u.ffUid.includes(search) ||
      u.displayName.toLowerCase().includes(search.toLowerCase()),
  );

  const pendingRequests = transactions.filter((t) => t.status === 'pending');

  const handleToggleVerify = async (u: UserPublic) => {
    const next = !u.verified;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users_public', u.uid), {
        verified: next,
        updatedAt: serverTimestamp(),
      });
      if (privByUid[u.uid]) {
        batch.update(doc(db, 'users_private', u.uid), {
          kycStatus: next ? 'verified' : 'unverified',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      onNotify(`${u.ign} ${next ? 'verified' : 'unverified'}.`);
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_public/${u.uid}`);
    }
  };

  const handleToggleBan = async (u: UserPublic) => {
    try {
      await updateDoc(doc(db, 'users_public', u.uid), {
        banned: !u.banned,
        updatedAt: serverTimestamp(),
      });
      onNotify(`${u.ign} ${!u.banned ? 'suspended' : 'restored'}.`);
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_public/${u.uid}`);
    }
  };

  const handleGrantAdmin = async (u: UserPublic) => {
    const priv = privByUid[u.uid];
    if (!priv) return;
    try {
      await setDoc(doc(db, 'admins', u.uid), {
        uid: u.uid,
        email: priv.email,
        grantedBy: adminUid,
        createdAt: serverTimestamp(),
      });
      onNotify(`Admin role granted to ${u.ign}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `admins/${u.uid}`);
    }
  };

  const handleProcessPendingTx = async (tx: WalletTransaction, approve: boolean) => {
    const priv = privByUid[tx.uid];
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'transactions', tx.id), {
        status: approve ? 'approved' : 'rejected',
        updatedAt: serverTimestamp(),
      });

      if (priv) {
        if (tx.type === 'deposit' && approve) {
          batch.update(doc(db, 'users_private', priv.uid), {
            walletBalance: (priv.walletBalance || 0) + tx.amount,
            updatedAt: serverTimestamp(),
          });
        } else if (tx.type === 'withdrawal' && !approve) {
          batch.update(doc(db, 'users_private', priv.uid), {
            winningBalance: (priv.winningBalance || 0) + tx.amount,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      onNotify(
        `${tx.type} request (${formatCurrency(tx.amount)}) ${approve ? 'approved' : 'rejected'}.`,
      );
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `transactions/${tx.id}`);
    }
  };

  const handleManualWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const priv = privByUid[walletUid];
    const pub = usersPublic.find((u) => u.uid === walletUid);
    const amt = Math.max(1, Number(walletDelta) || 0);
    if (!priv || !pub) return;

    const nextBalance =
      walletAction === 'credit'
        ? (priv.walletBalance || 0) + amt
        : Math.max(0, (priv.walletBalance || 0) - amt);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users_private', priv.uid), {
        walletBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });
      const txId = `adm_${priv.uid}_${Date.now()}`.slice(0, 120);
      batch.set(doc(db, 'transactions', txId), {
        uid: priv.uid,
        playerIgn: pub.ign,
        type: walletAction === 'credit' ? 'admin_credit' : 'admin_debit',
        amount: amt,
        status: 'completed',
        reference: adminUid.slice(0, 24),
        upiId: '',
        note: walletNote.trim().slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onNotify(`${walletAction === 'credit' ? 'Credited' : 'Debited'} ${formatCurrency(amt)} for ${pub.ign}.`);
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users_private/${priv.uid}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pending Deposits & Withdrawals */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-white">
            Approve Withdrawals & Deposit Requests
          </h2>
          <span className="text-xs font-mono-num text-amber-400">
            {pendingRequests.length} pending
          </span>
        </div>
        {pendingRequests.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            All withdrawal and deposit requests are settled.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-3 px-4 font-medium">Player</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">UPI / Reference</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {pendingRequests.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-4 font-medium text-white">{tx.playerIgn}</td>
                    <td className="py-3 px-4 capitalize text-slate-300">{tx.type}</td>
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-300">
                      {tx.upiId || tx.reference}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-bold text-right text-amber-400">
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleProcessPendingTx(tx, true)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleProcessPendingTx(tx, false)}
                        className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Manage Wallet Tool */}
      <form
        onSubmit={handleManualWallet}
        className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4"
      >
        <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
          <Wallet className="w-5 h-5 text-orange-400" />
          Manage Player Wallet
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            required
            value={walletUid}
            onChange={(e) => setWalletUid(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
          >
            <option value="">Select player...</option>
            {usersPublic.map((u) => {
              const p = privByUid[u.uid];
              const bal = p ? p.walletBalance + p.winningBalance + p.bonusBalance : 0;
              return (
                <option key={u.uid} value={u.uid}>
                  {u.ign} ({formatCurrency(bal)})
                </option>
              );
            })}
          </select>
          <select
            value={walletAction}
            onChange={(e) => setWalletAction(e.target.value as 'credit' | 'debit')}
            className="px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
          >
            <option value="credit">Credit Deposit Balance</option>
            <option value="debit">Debit Deposit Balance</option>
          </select>
          <input
            type="number"
            min={1}
            required
            value={walletDelta}
            onChange={(e) => setWalletDelta(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
          />
          <input
            type="text"
            value={walletNote}
            onChange={(e) => setWalletNote(e.target.value)}
            placeholder="Reason note"
            className="px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold cursor-pointer"
        >
          Apply Wallet Adjustment
        </button>
      </form>

      {/* Manage Players */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-xl font-bold text-white">Manage Players</h3>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search IGN, Name, or FF UID..."
            className="px-3 py-1.5 rounded-xl bg-[#0B0D11] border border-white/10 text-xs text-white w-full sm:w-64"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 px-4 font-medium">Player</th>
                <th className="py-3 px-4 font-medium">FF UID</th>
                <th className="py-3 px-4 font-medium text-right">Wallet</th>
                <th className="py-3 px-4 font-medium">KYC / Status</th>
                <th className="py-3 px-4 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredPlayers.map((u) => {
                const priv = privByUid[u.uid];
                const totalBal = priv
                  ? priv.walletBalance + priv.winningBalance + priv.bonusBalance
                  : 0;
                return (
                  <tr key={u.uid}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-white flex items-center gap-1.5">
                        {u.ign}
                        {u.verified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      </div>
                      <div className="text-xs text-slate-400">{priv?.email || u.displayName}</div>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-300">{u.ffUid}</td>
                    <td className="py-3 px-4 font-mono-num text-right text-emerald-400">
                      {formatCurrency(totalBal)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={u.banned ? 'text-red-400 font-semibold' : 'text-slate-300'}>
                        {u.banned ? 'Banned' : priv?.kycStatus || 'active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleVerify(u)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        {u.verified ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleBan(u)}
                        className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {u.banned ? 'Unban' : 'Ban'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGrantAdmin(u)}
                        className="px-2.5 py-1 rounded-lg bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 text-xs cursor-pointer"
                      >
                        Make Admin
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
