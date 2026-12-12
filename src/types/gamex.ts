import { Timestamp } from 'firebase/firestore';

export const ASSETS = {
  heroBattleRoyale: '/src/assets/images/hero_battle_royale_1796797043076.jpg',
  bannerClashSquad: '/src/assets/images/banner_clash_squad_1796797043398.jpg',
  bannerWeeklyChampionship: '/src/assets/images/banner_weekly_championship_1796797044052.jpg',
  emblemLogo: '/src/assets/images/emblem_gamex_logo_1796797043089.jpg',
  avatarProPlayer: '/src/assets/images/avatar_pro_player_1796797045186.jpg',
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'floraseducation@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'floraseducation@gmail.com',
  'u03998054@gmail.com',
] as const;

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.some((adminEmail) => adminEmail.toLowerCase() === normalized);
}

// Verbatim schema limits synchronized with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  displayNameMin: 2,
  displayNameMax: 50,
  ignMin: 2,
  ignMax: 32,
  ffUidMin: 5,
  ffUidMax: 16,
  ffUidPattern: /^[0-9]+$/,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  phoneMax: 20,
  upiIdMax: 80,
  tournamentTitleMin: 3,
  tournamentTitleMax: 80,
  rulesMax: 1000,
  teamNameMax: 40,
  roomCredMax: 40,
  releaseNoteMax: 200,
  notifTitleMax: 100,
  notifMessageMax: 500,
  subjectMin: 3,
  subjectMax: 120,
  descriptionMin: 5,
  descriptionMax: 1000,
  evidenceNoteMax: 300,
  adminReplyMax: 500,
  announcementMax: 300,
} as const;

export type TournamentMode = 'Solo' | 'Duo' | 'Squad';
export type GameType = 'Battle Royale' | 'Clash Squad' | 'Custom Room';
export type ScheduleType = 'Daily' | 'Weekly' | 'Special';
export type EntryType = 'Free' | 'Paid';
export type MapName = 'Bermuda' | 'Purgatory' | 'Kalahari' | 'Alpine' | 'NexTerra';
export type TournamentStatus = 'upcoming' | 'live' | 'completed' | 'cancelled';
export type BannerKey = 'battle_royale' | 'clash_squad' | 'weekly_championship';
export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export interface UserPublic {
  uid: string;
  displayName: string;
  ign: string;
  ffUid: string;
  avatarUrl: string;
  wins: number;
  kills: number;
  matchesPlayed: number;
  totalEarned: number;
  verified: boolean;
  banned: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivate {
  uid: string;
  email: string;
  phone: string;
  upiId: string;
  walletBalance: number;
  winningBalance: number;
  bonusBalance: number;
  kycStatus: KycStatus;
  twoFactorNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Tournament {
  id: string;
  title: string;
  mode: TournamentMode;
  gameType: GameType;
  scheduleType: ScheduleType;
  entryType: EntryType;
  entryFee: number;
  prizePool: number;
  perKillReward: number;
  mapName: MapName;
  maxSlots: number;
  joinedSlots: number;
  startTime: string;
  status: TournamentStatus;
  rules: string;
  bannerKey: BannerKey;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoomCredentials {
  roomId: string;
  roomPassword: string;
  releaseNote: string;
  updatedAt?: Timestamp;
}

export interface TournamentEntry {
  id: string;
  uid: string;
  tournamentId: string;
  tournamentTitle: string;
  ign: string;
  ffUid: string;
  teamName: string;
  slotNumber: number;
  entryFeePaid: number;
  status: 'confirmed' | 'disqualified' | 'refunded';
  createdAt?: Timestamp;
}

export interface MatchResult {
  id: string;
  tournamentId: string;
  tournamentTitle: string;
  winnerUid: string;
  winnerIgn: string;
  rank: number;
  kills: number;
  prizeAmount: number;
  createdAt?: Timestamp;
}

export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'entry_fee'
  | 'prize_win'
  | 'admin_credit'
  | 'admin_debit'
  | 'refund';

export type TransactionStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface WalletTransaction {
  id: string;
  uid: string;
  playerIgn: string;
  type: TransactionType;
  amount: number;
  status: TransactionStatus;
  reference: string;
  upiId: string;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  targetUid: string;
  title: string;
  message: string;
  category: 'tournament' | 'room' | 'wallet' | 'system';
  createdAt?: Timestamp;
}

export interface ComplaintTicket {
  id: string;
  uid: string;
  playerIgn: string;
  tournamentId: string;
  category: 'dispute' | 'cheater_report' | 'wallet' | 'account' | 'other';
  subject: string;
  description: string;
  evidenceNote: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  adminReply: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  imageKey: BannerKey;
  ctaText: string;
  targetMode: string;
  active: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
}

export interface AppSettings {
  platformName: string;
  maintenanceMode: boolean;
  minWithdrawal: number;
  minDeposit: number;
  supportEmail: string;
  supportWhatsapp: string;
  antiCheatVersion: string;
  announcement: string;
  updatedAt?: Timestamp;
}

export function getBannerImage(key: BannerKey): string {
  switch (key) {
    case 'clash_squad':
      return ASSETS.bannerClashSquad;
    case 'weekly_championship':
      return ASSETS.bannerWeeklyChampionship;
    case 'battle_royale':
    default:
      return ASSETS.heroBattleRoyale;
  }
}

export function formatCurrency(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}
