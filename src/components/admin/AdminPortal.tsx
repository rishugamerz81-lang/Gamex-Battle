import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { signInWithEmailAndPassword, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquareWarning,
  Receipt,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../../lib/firebase';
import { seedStarterArenaData } from '../../lib/seedData';
import {
  AppSettings,
  ASSETS,
  BannerItem,
  BannerKey,
  ComplaintTicket,
  formatCurrency,
  NotificationItem,
  Tournament,
  TournamentEntry,
  UserPrivate,
  UserPublic,
  WalletTransaction,
} from '../../types/gamex';
import {
  AdminPlayersAndFinancePanel,
  AdminResultsAndEntriesPanel,
  AdminTournamentsPanel,
} from './AdminOperationsPanels';

type AdminTab =
  | 'dashboard'
  | 'tournaments'
  | 'results'
  | 'players'
  | 'payments'
  | 'notifications'
  | 'complaints'
  | 'banners'
  | 'reports'
  | 'settings';

interface AdminPortalProps {
  firebaseUser: User | null;
  isAdmin: boolean;
  onExitToPlayerApp: () => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  platformName: 'GAME X BATTLE',
  maintenanceMode: false,
  minWithdrawal: 50,
  minDeposit: 20,
  supportEmail: 'support@gamexbattle.gg',
  supportWhatsapp: '+91 98765 43210',
  antiCheatVersion: 'FairPlay Shield 2.4',
  announcement:
    'Room ID & Password unlock automatically 15 minutes before match time inside Tournament Details and My Matches.',
};

export function AdminPortal({ firebaseUser, isAdmin, onExitToPlayerApp }: AdminPortalProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Admin Login Form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Admin Workspace State
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [usersPublic, setUsersPublic] = useState<UserPublic[]>([]);
  const [usersPrivate, setUsersPrivate] = useState<UserPrivate[]>([]);
  const [entries, setEntries] = useState<TournamentEntry[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintTicket[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [toast, setToast] = useState('');
  const [seeding, setSeeding] = useState(false);

  // Notification Composer
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifCategory, setNotifCategory] = useState<NotificationItem['category']>('tournament');
  const [notifTarget, setNotifTarget] = useState('all');

  // Complaint Reply Drafts
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Banner Composer
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerImageKey, setBannerImageKey] = useState<BannerKey>('battle_royale');
  const [bannerCta, setBannerCta] = useState('Join Now');

  // Payment Filter
  const [txFilter, setTxFilter] = useState<'all' | WalletTransaction['type']>('all');

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const loadAdminData = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    try {
      const [
        tSnap,
        pubSnap,
        privSnap,
        entSnap,
        txSnap,
        notifSnap,
        cmpSnap,
        banSnap,
        setSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'tournaments'), orderBy('createdAt', 'desc'), limit(60))),
        getDocs(query(collection(db, 'users_public'), limit(100))),
        getDocs(query(collection(db, 'users_private'), limit(100))),
        getDocs(query(collection(db, 'entries'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(40))),
        getDocs(query(collection(db, 'complaints'), orderBy('createdAt', 'desc'), limit(50))),
        getDocs(query(collection(db, 'banners'), orderBy('sortOrder', 'asc'), limit(20))),
        getDoc(doc(db, 'app_settings', 'global')),
      ]);

      setTournaments(
        tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) })),
      );
      setUsersPublic(pubSnap.docs.map((d) => d.data() as UserPublic));
      setUsersPrivate(privSnap.docs.map((d) => d.data() as UserPrivate));
      setEntries(
        entSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentEntry, 'id'>) })),
      );
      setTransactions(
        txSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WalletTransaction, 'id'>) })),
      );
      setNotifications(
        notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })),
      );
      setComplaints(
        cmpSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ComplaintTicket, 'id'>) })),
      );
      setBanners(
        banSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BannerItem, 'id'>) })),
      );
      if (setSnap.exists()) {
        setSettings(setSnap.data() as AppSettings);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'adminConsole');
    }
  }, [firebaseUser, isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAdminGoogleLogin = async () => {
    setLoginError('');
    setLoginLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        setLoginError('Popup blocked by browser. Please allow popups and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setLoginError(
          `Domain "${window.location.hostname}" is not in Firebase Authorized Domains.`,
        );
      } else {
        setLoginError(error instanceof Error ? error.message : 'Google Sign-In failed.');
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
    } catch (error: unknown) {
      setLoginError(error instanceof Error ? error.message : 'Admin login failed.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSeedStarterData = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    try {
      await seedStarterArenaData(firebaseUser.uid);
      notify('Starter tournaments, banners, notifications, and settings published!');
      await loadAdminData();
    } finally {
      setSeeding(false);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (notifTitle.trim().length < 2 || notifMessage.trim().length < 2) return;
    try {
      const id = `notif_${Date.now()}`;
      await setDoc(doc(db, 'notifications', id), {
        targetUid: notifTarget.trim() || 'all',
        title: notifTitle.trim().slice(0, 100),
        message: notifMessage.trim().slice(0, 500),
        category: notifCategory,
        createdAt: serverTimestamp(),
      });
      setNotifTitle('');
      setNotifMessage('');
      notify('Notification broadcasted.');
      loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'notifications');
    }
  };

  const handleUpdateComplaint = async (
    c: ComplaintTicket,
    nextStatus: ComplaintTicket['status'],
  ) => {
    try {
      await updateDoc(doc(db, 'complaints', c.id), {
        status: nextStatus,
        adminReply: (replyDrafts[c.id] ?? c.adminReply).slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      notify(`Complaint marked ${nextStatus}.`);
      loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `complaints/${c.id}`);
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bannerTitle.trim().length < 2) return;
    try {
      const id = `ban_${Date.now()}`;
      await setDoc(doc(db, 'banners', id), {
        title: bannerTitle.trim().slice(0, 80),
        subtitle: bannerSubtitle.trim().slice(0, 160),
        imageKey: bannerImageKey,
        ctaText: bannerCta.trim().slice(0, 30) || 'Join Now',
        targetMode: 'all',
        active: true,
        sortOrder: banners.length + 1,
        createdAt: serverTimestamp(),
      });
      setBannerTitle('');
      setBannerSubtitle('');
      notify('Banner created.');
      loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'banners');
    }
  };

  const handleToggleBanner = async (b: BannerItem) => {
    try {
      await updateDoc(doc(db, 'banners', b.id), { active: !b.active });
      loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `banners/${b.id}`);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'banners', id));
      loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `banners/${id}`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'app_settings', 'global'), {
        platformName: settings.platformName.trim().slice(0, 50) || 'GAME X BATTLE',
        maintenanceMode: settings.maintenanceMode,
        minWithdrawal: Math.max(10, Number(settings.minWithdrawal) || 50),
        minDeposit: Math.max(10, Number(settings.minDeposit) || 20),
        supportEmail: settings.supportEmail.trim().slice(0, 100),
        supportWhatsapp: settings.supportWhatsapp.trim().slice(0, 30),
        antiCheatVersion: settings.antiCheatVersion.trim().slice(0, 30),
        announcement: settings.announcement.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      notify('App settings saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'app_settings/global');
    }
  };

  const analytics = useMemo(() => {
    const liveMatches = tournaments.filter((t) => t.status === 'live').length;
    const pendingWithdrawals = transactions.filter(
      (t) => t.type === 'withdrawal' && t.status === 'pending',
    );
    const totalEntryVolume = transactions
      .filter((t) => t.type === 'entry_fee')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalPrizesPaid = transactions
      .filter((t) => t.type === 'prize_win')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalDeposits = transactions
      .filter((t) => t.type === 'deposit' && (t.status === 'approved' || t.status === 'completed'))
      .reduce((sum, t) => sum + t.amount, 0);
    const soloCount = tournaments.filter((t) => t.mode === 'Solo').length;
    const duoCount = tournaments.filter((t) => t.mode === 'Duo').length;
    const squadCount = tournaments.filter((t) => t.mode === 'Squad').length;
    return {
      liveMatches,
      pendingWithdrawalsCount: pendingWithdrawals.length,
      pendingWithdrawalsAmount: pendingWithdrawals.reduce((s, t) => s + t.amount, 0),
      totalEntryVolume,
      totalPrizesPaid,
      totalDeposits,
      soloCount,
      duoCount,
      squadCount,
    };
  }, [tournaments, transactions]);

  const handleExportCsv = () => {
    const headers = ['ID', 'PlayerIGN', 'Type', 'Amount', 'Status', 'Reference', 'UPI'];
    const rows = transactions.map((t) => [
      t.id,
      t.playerIgn,
      t.type,
      String(t.amount),
      t.status,
      t.reference,
      t.upiId,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gamexbattle_financial_report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Dedicated Admin Login Gate
  if (!firebaseUser || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0D11] text-[#F4F6FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#131720] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={ASSETS.emblemLogo}
                alt="GAME X BATTLE Admin"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-orange-500/40"
              />
              <div>
                <h1 className="font-display text-2xl font-bold text-white leading-none">
                  GAME X BATTLE
                </h1>
                <p className="text-xs text-orange-400 font-medium mt-1">
                  Admin Console Portal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onExitToPlayerApp}
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Player App
            </button>
          </div>

          {firebaseUser && !isAdmin ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 space-y-1.5">
                <div className="font-semibold flex items-center gap-1.5">
                  <Lock className="w-4 h-4" />
                  Unauthorized Account
                </div>
                <p>
                  Signed in as <strong>{firebaseUser.email}</strong>, which does not have Admin role privileges. Sign in with an authorized Admin email.
                </p>
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
              >
                Sign Out & Switch Admin Account
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm text-slate-400">
                Restricted operations portal for managing Free Fire tournaments, Room IDs, player verifications, payouts, and platform analytics.
              </p>

              {loginError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={loginLoading}
                onClick={handleAdminGoogleLogin}
                className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
              >
                Admin Login with Google
              </button>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-white/10" />
                <span className="px-3 text-xs text-slate-500">or credentials</span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              <form onSubmit={handleAdminEmailLogin} className="space-y-3">
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Admin Email"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold cursor-pointer"
                >
                  Sign In to Admin Console
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
    { id: 'tournaments', label: 'Tournaments & Rooms', icon: Swords },
    { id: 'results', label: 'Results & Entries', icon: Trophy },
    { id: 'players', label: 'Players & Withdrawals', icon: Users },
    { id: 'payments', label: 'Payment History', icon: Receipt },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'complaints', label: 'Complaints & Disputes', icon: MessageSquareWarning },
    { id: 'banners', label: 'Manage Banners', icon: ImageIcon },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'settings', label: 'App Settings', icon: Settings },
  ];

  const filteredTransactions =
    txFilter === 'all' ? transactions : transactions.filter((t) => t.type === txFilter);

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F6FA] flex">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#10141C] border-r border-white/10">
        <div className="h-16 px-5 border-b border-white/10 flex items-center gap-2.5">
          <img
            src={ASSETS.emblemLogo}
            alt="GAME X BATTLE"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-orange-500/40"
          />
          <div>
            <div className="font-display text-lg font-extrabold text-white leading-none">
              GAME X ADMIN
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Operations Console</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={onExitToPlayerApp}
            className="w-full px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Switch to Player App
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full px-3.5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-red-400 flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/70 flex">
          <div className="w-72 bg-[#10141C] border-r border-white/10 p-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <span className="font-display text-xl font-bold text-white">GAME X ADMIN</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-slate-400 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${
                        tab === item.id ? 'bg-orange-600 text-white' : 'text-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={onExitToPlayerApp}
              className="w-full py-2.5 rounded-xl bg-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              Switch to Player App
            </button>
          </div>
        </div>
      )}

      {/* Main Console Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 border-b border-white/10 bg-[#0B0D11]/90 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/5 text-slate-200 cursor-pointer"
              aria-label="Open admin navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm text-slate-400 truncate">
              GAME X BATTLE Admin /{' '}
              <span className="text-white font-semibold capitalize">
                {navItems.find((n) => n.id === tab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarterData}
              className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {seeding ? 'Seeding...' : 'Seed Starter Arena'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {toast && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toast}</span>
            </div>
          )}

          {tab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Total Players</div>
                  <div className="font-mono-num text-3xl font-bold text-white mt-1">
                    {usersPublic.length}
                  </div>
                </div>
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Total Matches</div>
                  <div className="font-mono-num text-3xl font-bold text-white mt-1">
                    {tournaments.length}{' '}
                    <span className="text-xs font-normal text-orange-400">
                      ({analytics.liveMatches} Live)
                    </span>
                  </div>
                </div>
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Pending Withdrawals</div>
                  <div className="font-mono-num text-3xl font-bold text-amber-400 mt-1">
                    {analytics.pendingWithdrawalsCount}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num mt-0.5">
                    {formatCurrency(analytics.pendingWithdrawalsAmount)} queued
                  </div>
                </div>
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Prizes Distributed</div>
                  <div className="font-mono-num text-3xl font-bold text-emerald-400 mt-1">
                    {formatCurrency(analytics.totalPrizesPaid)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-xl font-bold text-white">
                    Recent Match Registrations
                  </h2>
                  {entries.length === 0 ? (
                    <p className="text-xs text-slate-400">No entries recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {entries.slice(0, 6).map((e) => (
                        <div key={e.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-semibold text-white">{e.ign}</span>
                            <span className="text-slate-400"> · {e.tournamentTitle}</span>
                          </div>
                          <span className="font-mono-num text-orange-400">Slot #{e.slotNumber}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-xl font-bold text-white">
                    Open Complaints & Disputes
                  </h2>
                  {complaints.filter((c) => c.status === 'open').length === 0 ? (
                    <p className="text-xs text-slate-400">No open complaints pending review.</p>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {complaints
                        .filter((c) => c.status === 'open')
                        .slice(0, 6)
                        .map((c) => (
                          <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                            <div className="truncate pr-3">
                              <span className="font-semibold text-white">{c.playerIgn}: </span>
                              <span className="text-slate-300">{c.subject}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setTab('complaints')}
                              className="text-orange-400 hover:underline shrink-0 cursor-pointer"
                            >
                              Review
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'tournaments' && (
            <AdminTournamentsPanel
              adminUid={firebaseUser.uid}
              tournaments={tournaments}
              onRefresh={loadAdminData}
              onNotify={notify}
            />
          )}

          {tab === 'results' && (
            <AdminResultsAndEntriesPanel
              usersPublic={usersPublic}
              usersPrivate={usersPrivate}
              entries={entries}
              tournaments={tournaments}
              onRefresh={loadAdminData}
              onNotify={notify}
            />
          )}

          {tab === 'players' && (
            <AdminPlayersAndFinancePanel
              adminUid={firebaseUser.uid}
              usersPublic={usersPublic}
              usersPrivate={usersPrivate}
              transactions={transactions}
              onRefresh={loadAdminData}
              onNotify={notify}
            />
          )}

          {tab === 'payments' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-white">
                  Complete Payment History
                </h2>
                <select
                  value={txFilter}
                  onChange={(e) => setTxFilter(e.target.value as 'all' | WalletTransaction['type'])}
                  className="px-3 py-1.5 rounded-xl bg-[#0B0D11] border border-white/10 text-xs text-white"
                >
                  <option value="all">All Types</option>
                  <option value="deposit">Deposits</option>
                  <option value="withdrawal">Withdrawals</option>
                  <option value="entry_fee">Entry Fees</option>
                  <option value="prize_win">Prize Wins</option>
                  <option value="admin_credit">Admin Credits</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-4 font-medium">Player</th>
                      <th className="py-3 px-4 font-medium">Type</th>
                      <th className="py-3 px-4 font-medium">Reference / UPI</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-3 px-4 font-medium text-white">{tx.playerIgn}</td>
                        <td className="py-3 px-4 capitalize text-slate-300">
                          {tx.type.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-400">
                          {tx.upiId || tx.reference || '—'}
                        </td>
                        <td className="py-3 px-4 capitalize text-xs font-semibold text-slate-200">
                          {tx.status}
                        </td>
                        <td className="py-3 px-4 font-mono-num font-bold text-right text-white">
                          {formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSendNotification}
                className="lg:col-span-5 bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <h2 className="font-display text-xl font-bold text-white">
                  Broadcast Notification
                </h2>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Target (`all` or Player UID)
                  </label>
                  <input
                    type="text"
                    value={notifTarget}
                    onChange={(e) => setNotifTarget(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Category</label>
                  <select
                    value={notifCategory}
                    onChange={(e) =>
                      setNotifCategory(e.target.value as NotificationItem['category'])
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  >
                    <option value="tournament">Tournament</option>
                    <option value="room">Room ID Release</option>
                    <option value="wallet">Wallet / Payout</option>
                    <option value="system">System Announcement</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    maxLength={100}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Message</label>
                  <textarea
                    rows={3}
                    required
                    value={notifMessage}
                    onChange={(e) => setNotifMessage(e.target.value)}
                    maxLength={500}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Send Notification
                </button>
              </form>

              <div className="lg:col-span-7 bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/5">
                {notifications.map((n) => (
                  <div key={n.id} className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs text-orange-400 font-semibold uppercase">
                        {n.category} · Target: {n.targetUid}
                      </div>
                      <div className="text-sm font-semibold text-white mt-0.5">{n.title}</div>
                      <div className="text-xs text-slate-300 mt-1">{n.message}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'complaints' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/5">
              <div className="px-5 py-4 border-b border-white/10">
                <h2 className="font-display text-xl font-bold text-white">
                  Manage Complaints & Match Disputes
                </h2>
              </div>
              {complaints.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">No tickets filed yet.</div>
              ) : (
                complaints.map((c) => (
                  <div key={c.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-orange-400 font-semibold uppercase">
                        {c.category.replace('_', ' ')} · Player: {c.playerIgn}
                      </span>
                      <span className="font-semibold capitalize text-white">{c.status}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{c.subject}</h3>
                    <p className="text-xs text-slate-300">{c.description}</p>
                    {c.evidenceNote && (
                      <p className="text-xs text-slate-400">Evidence: {c.evidenceNote}</p>
                    )}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={replyDrafts[c.id] ?? c.adminReply}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="Write admin resolution reply..."
                        className="flex-1 px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleUpdateComplaint(c, 'investigating')}
                        className="px-3 py-2 rounded-xl bg-amber-500/20 text-amber-300 text-xs font-semibold cursor-pointer"
                      >
                        Investigating
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateComplaint(c, 'resolved')}
                        className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateComplaint(c, 'dismissed')}
                        className="px-3 py-2 rounded-xl bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'banners' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleAddBanner}
                className="lg:col-span-5 bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <h2 className="font-display text-xl font-bold text-white">Create Home Banner</h2>
                <input
                  type="text"
                  required
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="Banner Headline"
                  maxLength={80}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={(e) => setBannerSubtitle(e.target.value)}
                  placeholder="Short description"
                  maxLength={160}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                />
                <select
                  value={bannerImageKey}
                  onChange={(e) => setBannerImageKey(e.target.value as BannerKey)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                >
                  <option value="battle_royale">Battle Royale Ridge</option>
                  <option value="clash_squad">Clash Squad Arena</option>
                  <option value="weekly_championship">Weekly Championship Stage</option>
                </select>
                <input
                  type="text"
                  value={bannerCta}
                  onChange={(e) => setBannerCta(e.target.value)}
                  placeholder="CTA Button Label"
                  maxLength={30}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Publish Banner
                </button>
              </form>

              <div className="lg:col-span-7 bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/5">
                {banners.map((b) => (
                  <div key={b.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-white text-sm">{b.title}</div>
                      <div className="text-xs text-slate-400">{b.subtitle}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBanner(b)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          b.active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {b.active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBanner(b.id)}
                        className="px-2.5 py-1 rounded-lg bg-red-500/10 text-red-400 text-xs cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-white">
                  Platform Reports & Analytics
                </h2>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Financial CSV
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Approved Deposits</div>
                  <div className="font-mono-num text-2xl font-bold text-white mt-1">
                    {formatCurrency(analytics.totalDeposits)}
                  </div>
                </div>
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Total Entry Collection</div>
                  <div className="font-mono-num text-2xl font-bold text-orange-400 mt-1">
                    {formatCurrency(analytics.totalEntryVolume)}
                  </div>
                </div>
                <div className="bg-[#131720] border border-white/10 rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Total Prizes Credited</div>
                  <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
                    {formatCurrency(analytics.totalPrizesPaid)}
                  </div>
                </div>
              </div>

              <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4">
                <h3 className="font-display text-xl font-bold text-white">
                  Tournament Mode Distribution
                </h3>
                <div className="space-y-3 text-xs">
                  {(
                    [
                      { label: 'Solo Tournaments', count: analytics.soloCount },
                      { label: 'Duo Tournaments', count: analytics.duoCount },
                      { label: 'Squad Tournaments', count: analytics.squadCount },
                    ] as const
                  ).map((row) => {
                    const pct = tournaments.length
                      ? Math.round((row.count / tournaments.length) * 100)
                      : 0;
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-slate-300">
                          <span>{row.label}</span>
                          <span className="font-mono-num">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div className="h-full bg-orange-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4 max-w-2xl"
            >
              <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Shield className="w-5 h-5 text-orange-400" />
                App Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Platform Name</label>
                  <input
                    type="text"
                    value={settings.platformName}
                    onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Anti-Cheat Version</label>
                  <input
                    type="text"
                    value={settings.antiCheatVersion}
                    onChange={(e) => setSettings({ ...settings, antiCheatVersion: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Min Deposit (INR)</label>
                  <input
                    type="number"
                    min={10}
                    value={settings.minDeposit}
                    onChange={(e) =>
                      setSettings({ ...settings, minDeposit: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Min Withdrawal (INR)</label>
                  <input
                    type="number"
                    min={10}
                    value={settings.minWithdrawal}
                    onChange={(e) =>
                      setSettings({ ...settings, minWithdrawal: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Support Email</label>
                  <input
                    type="email"
                    value={settings.supportEmail}
                    onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Support WhatsApp</label>
                  <input
                    type="text"
                    value={settings.supportWhatsapp}
                    onChange={(e) => setSettings({ ...settings, supportWhatsapp: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Global Announcement</label>
                  <input
                    type="text"
                    value={settings.announcement}
                    onChange={(e) => setSettings({ ...settings, announcement: e.target.value })}
                    maxLength={300}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.maintenanceMode}
                    onChange={(e) =>
                      setSettings({ ...settings, maintenanceMode: e.target.checked })
                    }
                    className="w-4 h-4 accent-orange-500"
                  />
                  Enable Maintenance Mode (pauses Player App access for non-admins)
                </label>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold cursor-pointer"
              >
                Save Global Settings
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
