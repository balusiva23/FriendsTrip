"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  ensureUserProfile,
  getUserProfile,
  signInWithGoogle,
  signOutUser,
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
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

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

      try {
        const profile = await ensureUserProfile(user);
        setUserProfile(profile);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load your user profile."
        );
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setError(null);
    const profile = await signInWithGoogle();
    setUserProfile(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    await signOutUser();
    setUserProfile(null);
    setFirebaseUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    const latest = await getUserProfile(firebaseUser.uid);
    if (latest) {
      setUserProfile(latest);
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
