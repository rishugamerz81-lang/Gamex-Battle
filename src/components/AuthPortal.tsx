import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertCircle, ArrowRight, CheckCircle2, Lock, Mail, Shield, UserCheck } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { ASSETS, SCHEMA_LIMITS } from '../types/gamex';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthPortalProps {
  firebaseUser: User | null;
  needsProfileSetup: boolean;
  onProfileCreated: () => void;
  onOpenAdminPortal: () => void;
}

export function AuthPortal({
  firebaseUser,
  needsProfileSetup,
  onProfileCreated,
  onOpenAdminPortal,
}: AuthPortalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [ign, setIgn] = useState('');
  const [ffUid, setFfUid] = useState('');
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [showEmailConsoleTip, setShowEmailConsoleTip] = useState(false);

  useEffect(() => {
    if (firebaseUser?.displayName && !displayName) {
      setDisplayName(firebaseUser.displayName.slice(0, SCHEMA_LIMITS.displayNameMax));
    }
  }, [firebaseUser, displayName]);

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setShowEmailConsoleTip(false);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Your browser blocked the Google Sign-In popup. Please allow popups for this site and click "Continue with Google (Gmail)" again.',
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Google sign-in popup was closed before completing. Please try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg(
          `Domain "${window.location.hostname}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setShowEmailConsoleTip(false);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else if (mode === 'signup') {
        const cleanName = displayName.trim();
        if (cleanName.length < SCHEMA_LIMITS.displayNameMin) {
          setErrorMsg('Please enter your full name (at least 2 characters).');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Account created! Please check your email inbox for the verification link, or sign in with Google for instant verification.',
        );
      } else if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg('Password reset email sent. Check your inbox and spam folder.');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setShowEmailConsoleTip(true);
        setErrorMsg(
          'Email/Password sign-up is not enabled in Firebase Console yet. Click "Continue with Google (Gmail)" below for instant 1-click sign-up!',
        );
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg('This email is already registered. Switch to Login or sign in with Google.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('Password must be at least 6 characters long.');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg(
          'Invalid email or password. Please check your credentials, reset password, or sign in with Google.',
        );
      } else if (code === 'auth/invalid-email') {
        setErrorMsg('Please enter a valid email address.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Too many attempts. Please wait a few minutes or continue with Google.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await firebaseUser.reload();
      await firebaseUser.getIdToken(true);
      if (auth.currentUser?.emailVerified) {
        window.location.reload();
      } else {
        setErrorMsg(
          'Email is not verified yet. Please click the verification link in your email inbox (also check Spam) and try again.',
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not check verification status.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await sendEmailVerification(firebaseUser);
      setInfoMsg('Verification email sent. After clicking the link, click "I Have Verified — Continue".');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg('');

    const cleanDisplay = (displayName || firebaseUser.displayName || 'Player').trim().slice(0, SCHEMA_LIMITS.displayNameMax);
    const cleanIgn = ign.trim();
    const cleanFfUid = ffUid.trim();
    const cleanPhone = phone.trim().slice(0, SCHEMA_LIMITS.phoneMax);
    const cleanUpi = upiId.trim().slice(0, SCHEMA_LIMITS.upiIdMax);

    if (cleanDisplay.length < SCHEMA_LIMITS.displayNameMin) {
      setErrorMsg('Display name must be at least 2 characters.');
      return;
    }
    if (cleanIgn.length < SCHEMA_LIMITS.ignMin || cleanIgn.length > SCHEMA_LIMITS.ignMax) {
      setErrorMsg('Free Fire IGN must be between 2 and 32 characters.');
      return;
    }
    if (
      cleanFfUid.length < SCHEMA_LIMITS.ffUidMin ||
      cleanFfUid.length > SCHEMA_LIMITS.ffUidMax ||
      !SCHEMA_LIMITS.ffUidPattern.test(cleanFfUid)
    ) {
      setErrorMsg('Free Fire UID must be 5 to 16 numeric digits.');
      return;
    }

    setLoading(true);
    try {
      const batch = writeBatch(db);
      const uid = firebaseUser.uid;
      const safeAvatar =
        firebaseUser.photoURL && firebaseUser.photoURL.length <= 300
          ? firebaseUser.photoURL
          : ASSETS.avatarProPlayer;
      const safeEmail = (firebaseUser.email || `${uid}@gamex.local`).slice(0, 120);

      batch.set(doc(db, 'users_public', uid), {
        uid,
        displayName: cleanDisplay,
        ign: cleanIgn,
        ffUid: cleanFfUid,
        avatarUrl: safeAvatar,
        wins: 0,
        kills: 0,
        matchesPlayed: 0,
        totalEarned: 0,
        verified: false,
        banned: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'users_private', uid), {
        uid,
        email: safeEmail,
        phone: cleanPhone,
        upiId: cleanUpi,
        walletBalance: 0,
        winningBalance: 0,
        bonusBalance: 50,
        kycStatus: 'unverified',
        twoFactorNote: 'Google / Verified Email Protected',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      onProfileCreated();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users_public/${firebaseUser.uid}`);
    } finally {
      setLoading(false);
    }
  };

  const unverifiedEmailUser = firebaseUser && !firebaseUser.emailVerified;

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F6FA] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Hero Visual Column (1440px Desktop Presence) */}
      <div className="relative lg:col-span-7 min-h-[260px] lg:min-h-screen overflow-hidden flex flex-col justify-between p-6 sm:p-10 lg:p-14 border-b lg:border-b-0 lg:border-r border-white/10">
        <img
          src={ASSETS.heroBattleRoyale}
          alt="GAME X BATTLE Tournament Arena"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/70 to-[#0B0D11]/45" />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src={ASSETS.emblemLogo}
            alt="GAME X BATTLE"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover border border-orange-500/40"
          />
          <span className="font-display text-2xl font-extrabold tracking-tight text-white">
            GAME <span className="text-orange-500">X</span> BATTLE
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-4 my-8 lg:my-0">
          <p className="text-xs font-medium text-orange-400 tracking-wide">
            Official Free Fire Competitive Hub · Daily & Weekly Rooms
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.03] text-white text-balance">
            Drop In. Outplay Squads. Claim Verified Payouts.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
            Compete in Solo, Duo, Squad, Clash Squad, and Battle Royale tournaments with automatic Room ID & Password delivery, transparent leaderboards, and instant UPI withdrawals.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
            <span>Solo · Duo · Squad</span>
            <span aria-hidden="true">·</span>
            <span>₹50 Welcome Bonus</span>
            <span aria-hidden="true">·</span>
            <span>Anti-Cheat Fair Play</span>
          </div>
        </div>

        <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-slate-400 pt-6 border-t border-white/10">
          <span>GAME X BATTLE Esports Platform</span>
          <button
            type="button"
            onClick={onOpenAdminPortal}
            className="text-slate-300 hover:text-orange-400 underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
          >
            Admin Panel Portal
          </button>
        </div>
      </div>

      {/* Right Authentication / Onboarding Column */}
      <div className="lg:col-span-5 flex flex-col justify-center p-6 sm:p-10 lg:p-14 bg-[#0B0D11]">
        <div className="max-w-md w-full mx-auto space-y-6">
          {unverifiedEmailUser ? (
            <div className="bg-[#131720] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-3 text-amber-400">
                <Mail className="w-5 h-5 shrink-0" />
                <h2 className="font-display text-2xl font-bold text-white">Verify Your Email</h2>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Signed in as <span className="font-medium text-white">{firebaseUser.email}</span>. Please click the verification link sent to your inbox, then reload. Or sign in with Google for instant verification.
              </p>
              {infoMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                  {infoMsg}
                </div>
              )}
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleCheckVerification}
                  className="w-full py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {loading ? 'Checking...' : 'I Have Verified — Continue'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResendVerification}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Sign Out & Use Another Account
                </button>
              </div>
            </div>
          ) : needsProfileSetup && firebaseUser ? (
            <form
              onSubmit={handleCompleteProfile}
              className="bg-[#131720] border border-white/10 rounded-2xl p-6 space-y-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-orange-400 text-xs font-medium">
                  <UserCheck className="w-4 h-4" />
                  <span>One-Time Player Registration</span>
                </div>
                <h2 className="font-display text-3xl font-bold text-white">
                  Link Your Free Fire ID
                </h2>
                <p className="text-xs text-slate-400">
                  Your IGN and Free Fire UID are used to verify room slots and credit prize winnings. You will receive ₹50 Welcome Bonus on completion.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    maxLength={SCHEMA_LIMITS.displayNameMax}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Free Fire IGN
                    </label>
                    <input
                      type="text"
                      required
                      value={ign}
                      onChange={(e) => setIgn(e.target.value)}
                      placeholder="e.g. X_VIPER_FF"
                      maxLength={SCHEMA_LIMITS.ignMax}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Free Fire UID
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      value={ffUid}
                      onChange={(e) => setFfUid(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="e.g. 2489104521"
                      maxLength={SCHEMA_LIMITS.ffUidMax}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      WhatsApp / Phone (Optional)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      maxLength={SCHEMA_LIMITS.phoneMax}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      UPI ID for Payouts (Optional)
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="player@upi"
                      maxLength={SCHEMA_LIMITS.upiIdMax}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D11] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {loading ? 'Creating Profile...' : 'Enter Arena & Claim ₹50 Bonus'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full py-1.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Switch Google Account
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                  {mode === 'login' && 'Player Login'}
                  {mode === 'signup' && 'Create Player Account'}
                  {mode === 'forgot' && 'Reset Password'}
                </h2>
                <p className="text-sm text-slate-400">
                  {mode === 'login' && 'Sign in to join tournaments, view Room IDs, and manage your wallet.'}
                  {mode === 'signup' && 'Register to compete in Free Fire tournaments and win cash prizes.'}
                  {mode === 'forgot' && 'Enter your registered email to receive a password reset link.'}
                </p>
              </div>

              {/* Segmented Mode Switcher */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'login' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'signup' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'forgot' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Forgot
                </button>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  {showEmailConsoleTip && (
                    <div className="pl-6 space-y-2">
                      <p className="text-slate-300">
                        To enable manual Email/Password sign-up: open Firebase Console → Authentication → Sign-in method → Enable Email/Password.
                      </p>
                      <button
                        type="button"
                        onClick={handleGoogleLogin}
                        className="px-3 py-1.5 rounded-lg bg-white text-slate-950 font-semibold cursor-pointer"
                      >
                        Sign Up Instantly with Gmail / Google
                      </button>
                    </div>
                  )}
                </div>
              )}

              {infoMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {/* Primary Instant Google / Gmail Sign-In & Sign-Up */}
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-950 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.31 0 3.26 2.69 1.29 6.61l3.66 2.84C5.81 6.86 8.65 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-2 3.72-4.94 3.72-8.69z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M4.95 14.55c-.22-.66-.35-1.36-.35-2.05s.13-1.39.35-2.05L1.29 7.61C.47 9.23 0 11.06 0 13s.47 3.77 1.29 5.39l3.66-2.84z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.7-2.87c-1.08.72-2.45 1.16-4.23 1.16-3.35 0-6.19-1.86-7.05-4.45l-3.66 2.84C3.26 21.31 7.31 24 12 24z"
                  />
                </svg>
                {mode === 'signup' ? 'Sign Up with Gmail / Google' : 'Continue with Gmail / Google'}
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/10" />
                <span className="px-3 text-xs text-slate-500">or with email</span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="player@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {loading
                    ? 'Please wait...'
                    : mode === 'login'
                      ? 'Login to Arena'
                      : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-orange-400" />
                  Protected by FairPlay Rules
                </span>
                <button
                  type="button"
                  onClick={onOpenAdminPortal}
                  className="text-slate-300 hover:text-orange-400 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Admin Panel Login
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
