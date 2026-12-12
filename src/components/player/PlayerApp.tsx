import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { Award, Gamepad2, Swords, User, Wallet } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { seedStarterArenaData } from '../../lib/seedData';
import {
  AppSettings,
  ASSETS,
  BannerItem,
  ComplaintTicket,
  formatCurrency,
  MatchResult,
  NotificationItem,
  Tournament,
  TournamentEntry,
  UserPrivate,
  UserPublic,
  WalletTransaction,
} from '../../types/gamex';
import { HomeDashboard } from './HomeDashboard';
import { LeaderboardView } from './LeaderboardView';
import { MyMatchesView } from './MyMatchesView';
import { ProfileAndMoreView } from './ProfileAndMoreView';
import { TournamentDetailModal } from './TournamentDetailModal';
import { WalletView } from './WalletView';

type PlayerTab = 'home' | 'matches' | 'wallet' | 'leaderboard' | 'profile';

interface PlayerAppProps {
  uid: string;
  userPublic: UserPublic;
  userPrivate: UserPrivate;
  isAdmin: boolean;
  onRefreshProfiles: () => void;
  onOpenAdminPortal: () => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  platformName: 'GAME X BATTLE',
  maintenanceMode: false,
  minWithdrawal: 50,
  minDeposit: 20,
  supportEmail: 'support@gamexbattle.gg',
  supportWhatsapp: '+91 98765 43210',
  antiCheatVersion: 'FairPlay Shield 2.4',
  announcement: '',
};

export function PlayerApp({
  uid,
  userPublic,
  userPrivate,
  isAdmin,
  onRefreshProfiles,
  onOpenAdminPortal,
}: PlayerAppProps) {
  const [activeTab, setActiveTab] = useState<PlayerTab>('home');
  const [profileSubTab, setProfileSubTab] = useState<
    'profile' | 'notifications' | 'support' | 'policies'
  >('profile');
  const [disputeTournamentId, setDisputeTournamentId] = useState('');

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [entries, setEntries] = useState<TournamentEntry[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [rankedPlayers, setRankedPlayers] = useState<UserPublic[]>([]);
  const [recentResults, setRecentResults] = useState<MatchResult[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintTicket[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loadingTournaments, setLoadingTournaments] = useState(true);
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);

  // Live listener for tournaments
  useEffect(() => {
    const q = query(collection(db, 'tournaments'), orderBy('createdAt', 'desc'), limit(40));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setTournaments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) })),
        );
        setLoadingTournaments(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'tournaments');
      },
    );
    return unsubscribe;
  }, []);

  // Load player-scoped entries, transactions, banners, settings, leaderboard, notifications, complaints
  const loadPlayerWorkspace = useCallback(async () => {
    try {
      const [
        bannersSnap,
        entriesSnap,
        txSnap,
        playersSnap,
        resultsSnap,
        notifAllSnap,
        notifPersonalSnap,
        complaintsSnap,
        settingsSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'banners'), orderBy('sortOrder', 'asc'), limit(10))),
        getDocs(query(collection(db, 'entries'), where('uid', '==', uid), limit(50))),
        getDocs(
          query(
            collection(db, 'transactions'),
            where('uid', '==', uid),
            limit(50),
          ),
        ),
        getDocs(
          query(collection(db, 'users_public'), orderBy('totalEarned', 'desc'), limit(30)),
        ),
        getDocs(
          query(collection(db, 'match_results'), orderBy('createdAt', 'desc'), limit(20)),
        ),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('targetUid', '==', 'all'),
            limit(20),
          ),
        ),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('targetUid', '==', uid),
            limit(20),
          ),
        ),
        getDocs(
          query(
            collection(db, 'complaints'),
            where('uid', '==', uid),
            limit(20),
          ),
        ),
        getDoc(doc(db, 'app_settings', 'global')),
      ]);

      setBanners(
        bannersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BannerItem, 'id'>) })),
      );
      setEntries(
        entriesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentEntry, 'id'>) })),
      );
      setTransactions(
        txSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WalletTransaction, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)),
      );
      setRankedPlayers(playersSnap.docs.map((d) => d.data() as UserPublic));
      setRecentResults(
        resultsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MatchResult, 'id'>) })),
      );

      const mergedNotifs = [
        ...notifAllSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        })),
        ...notifPersonalSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        })),
      ].sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setNotifications(mergedNotifs);

      setComplaints(
        complaintsSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ComplaintTicket, 'id'>),
          }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)),
      );

      if (settingsSnap.exists()) {
        setSettings(settingsSnap.data() as AppSettings);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'playerWorkspace');
    }
  }, [uid]);

  useEffect(() => {
    loadPlayerWorkspace();
  }, [loadPlayerWorkspace]);

  const tournamentsById = useMemo(() => {
    const map: Record<string, Tournament> = {};
    for (const t of tournaments) map[t.id] = t;
    return map;
  }, [tournaments]);

  const myEntriesByTournamentId = useMemo(() => {
    const map: Record<string, TournamentEntry> = {};
    for (const e of entries) map[e.tournamentId] = e;
    return map;
  }, [entries]);

  const totalBalance =
    (userPrivate.walletBalance || 0) +
    (userPrivate.winningBalance || 0) +
    (userPrivate.bonusBalance || 0);

  const openDispute = (tournamentId: string) => {
    setSelectedTournament(null);
    setDisputeTournamentId(tournamentId);
    setProfileSubTab('support');
    setActiveTab('profile');
  };

  const handleSeedFromHome = async () => {
    await seedStarterArenaData(uid);
    await loadPlayerWorkspace();
  };

  // Sync selectedTournament if updated via live listener
  const currentSelectedTournament = selectedTournament
    ? tournamentsById[selectedTournament.id] || selectedTournament
    : null;

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F6FA] flex flex-col pb-20 md:pb-0">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#0B0D11]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={ASSETS.emblemLogo}
              alt="GAME X BATTLE"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-orange-500/40"
            />
            <span className="font-display text-xl font-extrabold tracking-tight text-white">
              GAME <span className="text-orange-500">X</span> BATTLE
            </span>
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home' ? 'text-white underline underline-offset-8 decoration-orange-500' : ''
              }`}
            >
              Tournaments
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'matches' ? 'text-white underline underline-offset-8 decoration-orange-500' : ''
              }`}
            >
              My Matches
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'wallet' ? 'text-white underline underline-offset-8 decoration-orange-500' : ''
              }`}
            >
              Wallet
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'leaderboard' ? 'text-white underline underline-offset-8 decoration-orange-500' : ''
              }`}
            >
              Leaderboard
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileSubTab('profile');
                setActiveTab('profile');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'profile' ? 'text-white underline underline-offset-8 decoration-orange-500' : ''
              }`}
            >
              Profile
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold font-mono-num transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {formatCurrency(totalBalance)}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {settings.maintenanceMode && !isAdmin ? (
          <div className="bg-[#131720] border border-amber-500/30 rounded-2xl p-10 text-center max-w-lg mx-auto my-12 space-y-3">
            <h1 className="font-display text-3xl font-bold text-white">Arena Maintenance</h1>
            <p className="text-sm text-slate-300">
              {settings.platformName} is currently performing scheduled server maintenance. Please check back shortly.
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeDashboard
                tournaments={tournaments}
                banners={banners}
                myEntriesByTournamentId={myEntriesByTournamentId}
                announcement={settings.announcement}
                loading={loadingTournaments}
                isAdmin={isAdmin}
                onSelectTournament={setSelectedTournament}
                onSeedData={handleSeedFromHome}
              />
            )}

            {activeTab === 'matches' && (
              <MyMatchesView
                entries={entries}
                tournamentsById={tournamentsById}
                onSelectTournament={setSelectedTournament}
                onReportDispute={openDispute}
                onBrowseTournaments={() => setActiveTab('home')}
              />
            )}

            {activeTab === 'wallet' && (
              <WalletView
                userPublic={userPublic}
                userPrivate={userPrivate}
                transactions={transactions}
                settings={settings}
                onRefresh={() => {
                  onRefreshProfiles();
                  loadPlayerWorkspace();
                }}
              />
            )}

            {activeTab === 'leaderboard' && (
              <LeaderboardView
                players={rankedPlayers}
                recentResults={recentResults}
                currentUid={uid}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileAndMoreView
                userPublic={userPublic}
                userPrivate={userPrivate}
                notifications={notifications}
                complaints={complaints}
                tournaments={tournaments}
                settings={settings}
                isAdmin={isAdmin}
                initialSubTab={profileSubTab}
                preselectedDisputeTournamentId={disputeTournamentId}
                onRefresh={() => {
                  onRefreshProfiles();
                  loadPlayerWorkspace();
                }}
                onOpenAdminPortal={onOpenAdminPortal}
              />
            )}
          </>
        )}
      </main>

      {/* Clean Desktop Footer */}
      <footer className="hidden md:block border-t border-white/10 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-slate-400">
          <span>
            {settings.platformName} · {settings.antiCheatVersion}
          </span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                setProfileSubTab('policies');
                setActiveTab('profile');
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Rules & Policies
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileSubTab('support');
                setActiveTab('profile');
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Support & Disputes
            </button>
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="hover:text-orange-400 transition-colors cursor-pointer"
            >
              Admin Panel
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation Bar (64px <= 15% mobile height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0B0D11]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center"
      >
        {(
          [
            { id: 'home', label: 'Arena', icon: Gamepad2 },
            { id: 'matches', label: 'Matches', icon: Swords },
            { id: 'wallet', label: 'Wallet', icon: Wallet },
            { id: 'leaderboard', label: 'Ranks', icon: Award },
            { id: 'profile', label: 'Profile', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
                isActive ? 'text-orange-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tournament Details & Join Modal */}
      {currentSelectedTournament && (
        <TournamentDetailModal
          tournament={currentSelectedTournament}
          userPublic={userPublic}
          userPrivate={userPrivate}
          existingEntry={myEntriesByTournamentId[currentSelectedTournament.id]}
          onClose={() => setSelectedTournament(null)}
          onJoined={() => {
            onRefreshProfiles();
            loadPlayerWorkspace();
          }}
          onReportDispute={openDispute}
        />
      )}
    </div>
  );
}
