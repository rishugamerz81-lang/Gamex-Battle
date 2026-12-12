/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { AdminPortal } from './components/admin/AdminPortal';
import { AuthPortal } from './components/AuthPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlayerApp } from './components/player/PlayerApp';
import { SplashScreen } from './components/SplashScreen';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { isBootstrappedAdminEmail, UserPrivate, UserPublic } from './types/gamex';

function isAdminPortalLocation(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path.startsWith('/admin') ||
    hash.includes('admin') ||
    params.get('portal') === 'admin'
  );
}

function GameXBattleRoot() {
  const [showSplash, setShowSplash] = useState(true);
  const [portalMode, setPortalMode] = useState<'player' | 'admin'>(() =>
    isAdminPortalLocation() ? 'admin' : 'player',
  );

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userPublic, setUserPublic] = useState<UserPublic | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivate | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setPortalMode(isAdminPortalLocation() ? 'admin' : 'player');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loadProfiles = useCallback(async () => {
    if (!authReady || !firebaseUser) {
      setUserPublic(null);
      setUserPrivate(null);
      setIsAdmin(false);
      return;
    }

    setLoadingProfiles(true);
    try {
      const [pubSnap, privSnap, adminSnap] = await Promise.all([
        getDoc(doc(db, 'users_public', firebaseUser.uid)),
        getDoc(doc(db, 'users_private', firebaseUser.uid)),
        getDoc(doc(db, 'admins', firebaseUser.uid)),
      ]);

      setUserPublic(pubSnap.exists() ? (pubSnap.data() as UserPublic) : null);
      setUserPrivate(privSnap.exists() ? (privSnap.data() as UserPrivate) : null);
      const bootstrapped =
        Boolean(firebaseUser.emailVerified) &&
        isBootstrappedAdminEmail(firebaseUser.email);
      setIsAdmin(bootstrapped || adminSnap.exists());
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users_public/${firebaseUser.uid}`);
    } finally {
      setLoadingProfiles(false);
    }
  }, [authReady, firebaseUser]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const openAdminPortal = () => {
    window.history.pushState({}, '', '/admin');
    setPortalMode('admin');
  };

  const exitToPlayerApp = () => {
    window.history.pushState({}, '', '/');
    setPortalMode('player');
  };

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  if (!authReady || loadingProfiles) {
    return (
      <div className="min-h-screen bg-[#0B0D11] text-slate-300 flex items-center justify-center text-sm">
        Loading GAME X BATTLE...
      </div>
    );
  }

  if (portalMode === 'admin') {
    return (
      <AdminPortal
        firebaseUser={firebaseUser}
        isAdmin={isAdmin}
        onExitToPlayerApp={exitToPlayerApp}
      />
    );
  }

  const needsProfileSetup = Boolean(firebaseUser && firebaseUser.emailVerified && (!userPublic || !userPrivate));

  if (!firebaseUser || !firebaseUser.emailVerified || needsProfileSetup) {
    return (
      <AuthPortal
        firebaseUser={firebaseUser}
        needsProfileSetup={needsProfileSetup}
        onProfileCreated={loadProfiles}
        onOpenAdminPortal={openAdminPortal}
      />
    );
  }

  return (
    <PlayerApp
      uid={firebaseUser.uid}
      userPublic={userPublic!}
      userPrivate={userPrivate!}
      isAdmin={isAdmin}
      onRefreshProfiles={loadProfiles}
      onOpenAdminPortal={openAdminPortal}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameXBattleRoot />
    </ErrorBoundary>
  );
}
