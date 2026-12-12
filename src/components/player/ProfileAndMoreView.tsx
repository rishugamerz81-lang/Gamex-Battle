import React, { useState } from 'react';
import { sendPasswordResetEmail, signOut } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  FileText,
  HelpCircle,
  Lock,
  LogOut,
  ShieldCheck,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  AppSettings,
  ASSETS,
  ComplaintTicket,
  formatCurrency,
  NotificationItem,
  SCHEMA_LIMITS,
  Tournament,
  UserPrivate,
  UserPublic,
} from '../../types/gamex';

interface ProfileAndMoreViewProps {
  userPublic: UserPublic;
  userPrivate: UserPrivate;
  notifications: NotificationItem[];
  complaints: ComplaintTicket[];
  tournaments: Tournament[];
  settings: AppSettings;
  isAdmin: boolean;
  initialSubTab?: 'profile' | 'notifications' | 'support' | 'policies';
  preselectedDisputeTournamentId?: string;
  onRefresh: () => void;
  onOpenAdminPortal: () => void;
}

export function ProfileAndMoreView({
  userPublic,
  userPrivate,
  notifications,
  complaints,
  tournaments,
  settings,
  isAdmin,
  initialSubTab = 'profile',
  preselectedDisputeTournamentId = '',
  onRefresh,
  onOpenAdminPortal,
}: ProfileAndMoreViewProps) {
  const [subTab, setSubTab] = useState<'profile' | 'notifications' | 'support' | 'policies'>(
    initialSubTab,
  );

  // Profile Edit State
  const [displayName, setDisplayName] = useState(userPublic.displayName);
  const [ign, setIgn] = useState(userPublic.ign);
  const [ffUid, setFfUid] = useState(userPublic.ffUid);
  const [phone, setPhone] = useState(userPrivate.phone);
  const [upiId, setUpiId] = useState(userPrivate.upiId);
  const [savingProfile, setSavingProfile] = useState(false);

  // Support / Dispute Form State
  const [ticketCategory, setTicketCategory] = useState<ComplaintTicket['category']>(
    preselectedDisputeTournamentId ? 'dispute' : 'cheater_report',
  );
  const [ticketTournamentId, setTicketTournamentId] = useState(preselectedDisputeTournamentId);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketEvidence, setTicketEvidence] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');

    const cleanName = displayName.trim();
    const cleanIgn = ign.trim();
    const cleanFfUid = ffUid.trim();

    if (cleanName.length < SCHEMA_LIMITS.displayNameMin || cleanName.length > SCHEMA_LIMITS.displayNameMax) {
      setErr('Display name must be 2 to 50 characters.');
      return;
    }
    if (cleanIgn.length < SCHEMA_LIMITS.ignMin || cleanIgn.length > SCHEMA_LIMITS.ignMax) {
      setErr('Free Fire IGN must be 2 to 32 characters.');
      return;
    }
    if (
      cleanFfUid.length < SCHEMA_LIMITS.ffUidMin ||
      cleanFfUid.length > SCHEMA_LIMITS.ffUidMax ||
      !SCHEMA_LIMITS.ffUidPattern.test(cleanFfUid)
    ) {
      setErr('Free Fire UID must be 5 to 16 digits.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users_public', userPublic.uid), {
        displayName: cleanName,
        ign: cleanIgn,
        ffUid: cleanFfUid,
        avatarUrl: userPublic.avatarUrl || ASSETS.avatarProPlayer,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users_private', userPrivate.uid), {
        phone: phone.trim().slice(0, SCHEMA_LIMITS.phoneMax),
        upiId: upiId.trim().slice(0, SCHEMA_LIMITS.upiIdMax),
        twoFactorNote: userPrivate.twoFactorNote || 'Protected Account',
        updatedAt: serverTimestamp(),
      });
      setMsg('Player profile updated successfully.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_public/${userPublic.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestVerification = async () => {
    setMsg('');
    setErr('');
    if (userPrivate.kycStatus === 'pending' || userPrivate.kycStatus === 'verified') return;
    try {
      await updateDoc(doc(db, 'users_private', userPrivate.uid), {
        kycStatus: 'pending',
        updatedAt: serverTimestamp(),
      });
      setMsg('Player verification request submitted for Admin review.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_private/${userPrivate.uid}`);
    }
  };

  const handlePasswordReset = async () => {
    setMsg('');
    setErr('');
    if (!userPrivate.email) return;
    try {
      await sendPasswordResetEmail(auth, userPrivate.email);
      setMsg(`Password reset email sent to ${userPrivate.email}.`);
    } catch (error: unknown) {
      setErr(error instanceof Error ? error.message : 'Unable to send password reset email.');
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');

    if (ticketSubject.trim().length < SCHEMA_LIMITS.subjectMin) {
      setErr('Subject must be at least 3 characters.');
      return;
    }
    if (ticketDescription.trim().length < SCHEMA_LIMITS.descriptionMin) {
      setErr('Please provide full details (at least 5 characters).');
      return;
    }

    setSubmittingTicket(true);
    try {
      const ticketId = `cmp_${userPublic.uid}_${Date.now()}`.slice(0, 120);
      await setDoc(doc(db, 'complaints', ticketId), {
        uid: userPublic.uid,
        playerIgn: userPublic.ign,
        tournamentId: ticketTournamentId,
        category: ticketCategory,
        subject: ticketSubject.trim().slice(0, SCHEMA_LIMITS.subjectMax),
        description: ticketDescription.trim().slice(0, SCHEMA_LIMITS.descriptionMax),
        evidenceNote: ticketEvidence.trim().slice(0, SCHEMA_LIMITS.evidenceNoteMax),
        status: 'open',
        adminReply: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTicketSubject('');
      setTicketDescription('');
      setTicketEvidence('');
      setMsg('Support / Dispute ticket submitted. Admin response will appear below.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'complaints');
    } finally {
      setSubmittingTicket(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={userPublic.avatarUrl || ASSETS.avatarProPlayer}
            alt={userPublic.ign}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-orange-500/30"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-3xl font-bold text-white">{userPublic.ign}</h1>
              {userPublic.verified && (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" aria-label="Verified Player" />
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-400">
              UID <span className="font-mono-num text-slate-200">{userPublic.ffUid}</span> ·{' '}
              {userPublic.wins} Wins · {userPublic.kills} Kills ·{' '}
              <span className="text-emerald-400 font-mono-num">
                {formatCurrency(userPublic.totalEarned)} Earned
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="px-4 py-2.5 rounded-xl bg-orange-600/20 border border-orange-500/40 hover:bg-orange-600/30 text-orange-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Admin Panel
            </button>
          )}
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl w-fit">
        {(
          [
            { id: 'profile', label: 'Profile & Security', icon: UserCog },
            { id: 'notifications', label: `Notifications (${notifications.length})`, icon: Bell },
            { id: 'support', label: 'Disputes & Support', icon: HelpCircle },
            { id: 'policies', label: 'Rules, Policies & About', icon: FileText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSubTab(item.id);
                setMsg('');
                setErr('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subTab === item.id ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {err && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {subTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Edit Profile */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-white">Edit Player Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={SCHEMA_LIMITS.displayNameMax}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Free Fire IGN
                </label>
                <input
                  type="text"
                  required
                  value={ign}
                  onChange={(e) => setIgn(e.target.value)}
                  maxLength={SCHEMA_LIMITS.ignMax}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Free Fire UID
                </label>
                <input
                  type="text"
                  required
                  value={ffUid}
                  onChange={(e) => setFfUid(e.target.value.replace(/[^0-9]/g, ''))}
                  maxLength={SCHEMA_LIMITS.ffUidMax}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  WhatsApp / Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={SCHEMA_LIMITS.phoneMax}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Saved UPI ID for Payouts
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="player@upi"
                  maxLength={SCHEMA_LIMITS.upiIdMax}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {savingProfile ? 'Saving Changes...' : 'Save Profile'}
            </button>
          </form>

          {/* Player Verification & Account Security */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-orange-400" />
                  Player Verification
                </h3>
                <span
                  className={`text-xs font-semibold capitalize ${
                    userPrivate.kycStatus === 'verified'
                      ? 'text-emerald-400'
                      : userPrivate.kycStatus === 'pending'
                        ? 'text-amber-400'
                        : 'text-slate-400'
                  }`}
                >
                  {userPrivate.kycStatus}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Verified players unlock priority tournament slots and faster UPI withdrawal approvals.
              </p>
              {(userPrivate.kycStatus === 'unverified' || userPrivate.kycStatus === 'rejected') && (
                <button
                  type="button"
                  onClick={handleRequestVerification}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  Request UID Verification
                </button>
              )}
            </div>

            <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-orange-400" />
                Account Security
              </h3>
              <div className="text-xs text-slate-300 space-y-1.5">
                <div>
                  Registered Email: <strong className="text-white">{userPrivate.email}</strong>
                </div>
                <div>
                  Email Verification:{' '}
                  <strong className="text-emerald-400">
                    {auth.currentUser?.emailVerified ? 'Verified' : 'Pending'}
                  </strong>
                </div>
                <div>
                  Anti-Cheat Shield: <strong className="text-slate-200">{settings.antiCheatVersion}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={handlePasswordReset}
                className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                Send Password Reset Email
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'notifications' && (
        <div className="bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/5">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No notifications yet. Room announcements and payout alerts will appear here.
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-orange-400 uppercase">
                    {n.category}
                  </div>
                  <h3 className="text-sm font-semibold text-white">{n.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitTicket}
            className="lg:col-span-5 bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-white">
              Match Dispute & Support Ticket
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
              <select
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value as ComplaintTicket['category'])}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500"
              >
                <option value="dispute">Match Result Dispute</option>
                <option value="cheater_report">Report Cheater / Hacker</option>
                <option value="wallet">Wallet / Withdrawal Issue</option>
                <option value="account">Account / UID Verification</option>
                <option value="other">General Support</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Related Tournament (Optional)
              </label>
              <select
                value={ticketTournamentId}
                onChange={(e) => setTicketTournamentId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500"
              >
                <option value="">None / General</option>
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Subject</label>
              <input
                type="text"
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Brief summary of the issue"
                maxLength={SCHEMA_LIMITS.subjectMax}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={4}
                required
                value={ticketDescription}
                onChange={(e) => setTicketDescription(e.target.value)}
                placeholder="Describe suspect IGN, timestamp, or payment reference..."
                maxLength={SCHEMA_LIMITS.descriptionMax}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Clip / Screenshot Reference (Optional)
              </label>
              <input
                type="text"
                value={ticketEvidence}
                onChange={(e) => setTicketEvidence(e.target.value)}
                placeholder="Drive link or match replay note"
                maxLength={SCHEMA_LIMITS.evidenceNoteMax}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <button
              type="submit"
              disabled={submittingTicket}
              className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submittingTicket ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">Your Tickets & Disputes</h2>
              <span className="text-xs text-slate-400">
                Support: {settings.supportEmail}
              </span>
            </div>
            {complaints.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No support tickets or match disputes submitted.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {complaints.map((c) => (
                  <div key={c.id} className="p-4 sm:p-5 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-orange-400 uppercase">
                        {c.category.replace('_', ' ')}
                      </span>
                      <span className="text-xs font-semibold capitalize text-slate-200">
                        {c.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{c.subject}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{c.description}</p>
                    {c.adminReply && (
                      <div className="bg-[#0B0D11] border border-white/10 rounded-xl p-3 text-xs text-emerald-300">
                        <strong className="text-white">Admin Reply: </strong>
                        {c.adminReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'policies' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-2">
            <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-orange-400" />
              Anti-Cheat Rules & Fair Play Policy
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Third-party APKs, aimbots, wallhacks, macro scripts, emulators in mobile-only lobbies, and cross-team collusion are strictly prohibited. Offenders face immediate disqualification, prize forfeiture, and permanent UID bans.
            </p>
          </div>

          <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-2">
            <h3 className="font-display text-xl font-bold text-white">Customer Support</h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Official Helpdesk Email: <strong className="text-white">{settings.supportEmail}</strong>
              <br />
              WhatsApp Support: <strong className="text-white">{settings.supportWhatsapp}</strong>
              <br />
              Dispute resolution window: within 24 hours of match end.
            </p>
          </div>

          <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-2">
            <h3 className="font-display text-xl font-bold text-white">Privacy Policy</h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Your email, phone number, and UPI payout ID are stored in isolated private records accessible strictly to your account and authorized tournament administrators for prize settlement and verification.
            </p>
          </div>

          <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-2">
            <h3 className="font-display text-xl font-bold text-white">
              Terms, Conditions & About Us
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {settings.platformName} is an independent competitive esports organizer for Free Fire custom rooms. Players must be 18+ or have guardian consent to enter paid tournaments. Entry fees are non-refundable once room credentials are published unless a match is cancelled by Admin.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
