"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Compass, KeyRound, Loader2, ShieldCheck, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { ErrorState, FirebaseSetupBanner, LoadingState } from "@/components/ui/StateViews";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const {
    userProfile,
    loading,
    error,
    isConfigured,
    missingKeys,
    loginWithGoogle,
    loginWithEmailOrUsername,
    registerWithEmail,
    resetPassword,
  } = useAuth();

  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (!loading && userProfile) {
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
    }
  }, [loading, userProfile, nextPath, router]);

  const handleGoogleSignIn = async () => {
    setLoginError(null);
    setSigningIn(true);
    try {
      const profile = await loginWithGoogle();
      toast.success(`Welcome, ${profile.displayName}!`);
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not sign in with Google.";
      setLoginError(message);
      toast.error(message);
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSigningIn(true);
    try {
      if (authMode === "signin") {
        const profile = await loginWithEmailOrUsername(identifier, password);
        toast.success(`Welcome back, ${profile.displayName}!`);
      } else {
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters.");
        }
        const profile = await registerWithEmail({
          displayName: fullName,
          username: username.trim() || undefined,
          email,
          password,
        });
        toast.success(`Account created! Welcome, ${profile.displayName}!`);
      }
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Authentication failed.";
      setLoginError(message);
      toast.error(message);
    } finally {
      setSigningIn(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!identifier.trim()) {
      toast.error("Enter your email or username above first, then click Forgot password.");
      return;
    }
    try {
      const sentTo = await resetPassword(identifier);
      toast.success(`Password reset link sent to ${sentTo}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send reset email.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md">
          <LoadingState message="Checking authentication..." />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-b from-slate-50 via-blue-50/40 to-slate-100 px-4 py-10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="mx-auto w-full max-w-4xl">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
          {/* Brand overview */}
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2.5 rounded-2xl bg-blue-900 px-3.5 py-2 text-white shadow-sm">
              <Compass className="h-5 w-5" />
              <span className="text-sm font-bold tracking-wide">FriendsTrip</span>
            </div>

            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Plan Together. Travel Together.
              </h1>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                A simple private space for your friend group to organize trips, track
                budgets, split expenses accurately, share updates, and settle up without
                confusion.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
                <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Private Friend Groups
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Invite-only trips with Primary Admin & Co-Admin roles.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
                <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Accurate Expense & Budget Math
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Integer-paise INR calculations and separate contribution tracking.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Stay Logged In on Mobile
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sign in once with Google or Email/Username & Password—stays logged in
                    until you sign out or uninstall.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Login card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Sign in to FriendsTrip
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Use Google or your Email / Username and Password.
            </p>

            <div className="mt-5 space-y-4">
              {!isConfigured ? <FirebaseSetupBanner missingKeys={missingKeys} /> : null}
              {error || loginError ? (
                <ErrorState
                  title="Sign-in error"
                  message={loginError || error || "Authentication failed."}
                />
              ) : null}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={!isConfigured || signingIn}
                className="flex w-full items-center justify-center gap-3 rounded-xl bg-blue-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {signingIn ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#ffffff"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                <span className="mx-3 shrink text-xs font-medium text-slate-400">
                  OR USE EMAIL / USERNAME
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setAuthMode("signin")}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    authMode === "signin"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("signup")}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    authMode === "signup"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-3">
                {authMode === "signin" ? (
                  <>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Email or Username
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="you@gmail.com or username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          className="text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-400"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <input
                        type="password"
                        required
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Krishna"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Username (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. krishna23"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="friend@gmail.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Password (min 6 characters) *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Create a password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={!isConfigured || signingIn}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-900 bg-white px-5 py-2.5 text-sm font-semibold text-blue-900 transition hover:bg-blue-50 disabled:opacity-50 dark:border-blue-500 dark:bg-slate-800 dark:text-blue-300 dark:hover:bg-slate-700"
                >
                  <KeyRound className="h-4 w-4" />
                  {signingIn
                    ? "Please wait..."
                    : authMode === "signin"
                    ? "Sign In with Password"
                    : "Create Account"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-4">
          <div className="w-full max-w-md">
            <LoadingState message="Loading sign-in page..." />
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
