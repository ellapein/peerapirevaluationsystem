import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, firebaseConfigured, getAuthEnvironmentInfo } from '../lib/firebase';
import * as authService from '../services/authService';
import { getProfile, subscribeProfile } from '../services/userService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(firebaseConfigured);
  const [authError, setAuthError] = useState('');
  const registering = useRef(false);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  useEffect(() => {
    if (!firebaseConfigured) return undefined;

    let active = true;
    let unsubProfile;
    let redirectSettled = false;
    let authSettled = false;

    const envInfo = getAuthEnvironmentInfo();
    if (!envInfo.authDomain) {
      setAuthError('Firebase Auth domain is missing from configuration.');
    }

    const maybeFinishLoading = (hasUser) => {
      if (!active) return;
      if (!hasUser && redirectSettled && authSettled) {
        setLoading(false);
      }
    };

    void authService
      .completeGoogleRedirect()
      .then((redirectUser) => {
        if (!active) return;
        if (redirectUser) {
          setAuthError('');
        }
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(authService.friendlyError(err));
      })
      .finally(() => {
        redirectSettled = true;
        maybeFinishLoading(Boolean(auth.currentUser));
      });

    const unsubAuth = onAuthStateChanged(
      auth,
      (user) => {
        if (!active) return;
        authSettled = true;

        if (unsubProfile) {
          unsubProfile();
          unsubProfile = undefined;
        }

        setAuthUser(user);

        if (registering.current) return;
        if (!user) {
          setProfile(null);
          maybeFinishLoading(false);
          return;
        }

        setLoading(true);
        unsubProfile = subscribeProfile(
          user.uid,
          (nextProfile) => {
            if (!active) return;
            setProfile(nextProfile);
            setAuthError('');
            setLoading(false);
          },
          (err) => {
            if (!active) return;
            setProfile(null);
            setAuthError(authService.friendlyError(err));
            setLoading(false);
          },
        );
      },
      (err) => {
        if (!active) return;
        authSettled = true;
        setAuthUser(null);
        setProfile(null);
        setAuthError(authService.friendlyError(err));
        setLoading(false);
      },
    );

    return () => {
      active = false;
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    const user = auth.currentUser;
    setProfile(user ? await getProfile(user.uid) : null);
  }, []);

  const register = useCallback(async (fn) => {
    registering.current = true;
    try {
      const uid = await fn();
      setProfile(await getProfile(uid));
      setAuthError('');
    } finally {
      registering.current = false;
    }
  }, []);

  const completeStudentProfile = useCallback(async (v) => {
    const user = auth.currentUser;
    if (!user) throw new Error('No signed-in account found.');
    await authService.completeStudentProfile(user, v);
    setProfile(await getProfile(user.uid));
  }, []);

  const completeAdviserProfile = useCallback(async (v) => {
    const user = auth.currentUser;
    if (!user) throw new Error('No signed-in account found.');
    await authService.completeAdviserProfile(user, v);
    setProfile(await getProfile(user.uid));
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError('');
    return authService.loginWithGoogle();
  }, []);

  const value = useMemo(
    () => ({
      authUser,
      profile,
      loading,
      needsOnboarding: Boolean(authUser && !profile && !loading),
      authError,
      clearAuthError,
      login: authService.login,
      loginWithGoogle,
      logout: async () => {
        await authService.logout();
        setProfile(null);
        setAuthUser(null);
        setAuthError('');
      },
      registerStudent: (v) => register(() => authService.registerStudent(v)),
      registerAdviser: (v) => register(() => authService.registerAdviser(v)),
      completeStudentProfile,
      completeAdviserProfile,
      refreshProfile,
    }),
    [
      authUser,
      profile,
      loading,
      authError,
      clearAuthError,
      loginWithGoogle,
      register,
      completeStudentProfile,
      completeAdviserProfile,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
