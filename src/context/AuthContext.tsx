"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  buildFallbackUserProfile,
  ensureUserProfile,
  getUserProfile,
  sendResetPassword,
  signInWithEmailOrUsername,
  signInWithGoogle,
  signOutUser,
  signUpWithEmailAndUsername,
  subscribeToAuthChanges,
} from "@/lib/auth";
import { isFirebaseConfigured, missingFirebaseConfigKeys } from "@/lib/firebase";
import type { UserProfile } from "@/types";

interface AuthContextValue {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  missingKeys: string[];
  loginWithGoogle: () => Promise<UserProfile>;
  loginWithEmailOrUsername: (identifier: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (input: {
    displayName: string;
    username?: string;
    email: string;
    password: string;
  }) => Promise<UserProfile>;
  resetPassword: (identifier: string) => Promise<string>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readCachedProfile(uid: string): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`friendstrip-profile-${uid}`);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(profile: UserProfile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `friendstrip-profile-${profile.uid}`,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      return;
    }

    const unsubscribe = subscribeToAuthChanges(async (user) => {
      setFirebaseUser(user);
      setError(null);
      if (!user) {
        setUserProfile(null);
        setLoading(false);
        return;
      }

      // Immediately restore cached/fallback profile so mobile offline reopen never logs out
      const cached = readCachedProfile(user.uid) || buildFallbackUserProfile(user);
      setUserProfile(cached);
      setLoading(false);

      try {
        const profile = await ensureUserProfile(user);
        setUserProfile(profile);
        writeCachedProfile(profile);
      } catch {
        // Keep cached/fallback profile if device is offline or Firestore is temporarily unreachable
      }
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setError(null);
    const profile = await signInWithGoogle();
    setUserProfile(profile);
    writeCachedProfile(profile);
    return profile;
  }, []);

  const loginWithEmailOrUsername = useCallback(
    async (identifier: string, password: string) => {
      setError(null);
      const profile = await signInWithEmailOrUsername(identifier, password);
      setUserProfile(profile);
      writeCachedProfile(profile);
      return profile;
    },
    []
  );

  const registerWithEmail = useCallback(
    async (input: {
      displayName: string;
      username?: string;
      email: string;
      password: string;
    }) => {
      setError(null);
      const profile = await signUpWithEmailAndUsername(input);
      setUserProfile(profile);
      writeCachedProfile(profile);
      return profile;
    },
    []
  );

  const resetPassword = useCallback(async (identifier: string) => {
    setError(null);
    return sendResetPassword(identifier);
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    if (firebaseUser && typeof window !== "undefined") {
      window.localStorage.removeItem(`friendstrip-profile-${firebaseUser.uid}`);
    }
    await signOutUser();
    setUserProfile(null);
    setFirebaseUser(null);
  }, [firebaseUser]);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    const latest = await getUserProfile(firebaseUser.uid);
    if (latest) {
      setUserProfile(latest);
      writeCachedProfile(latest);
    }
  }, [firebaseUser]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        loading,
        error,
        isConfigured: isFirebaseConfigured,
        missingKeys: missingFirebaseConfigKeys,
        loginWithGoogle,
        loginWithEmailOrUsername,
        registerWithEmail,
        resetPassword,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
