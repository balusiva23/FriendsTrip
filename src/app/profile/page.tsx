"use client";

import React, { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { updateUserProfile } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";
import { UserAvatar } from "@/components/ui/StateViews";
import { SUPPORTED_CURRENCIES } from "@/utils/currency";
import type { CurrencyCode, UserProfile } from "@/types";

function ProfileForm({
  userProfile,
  refreshProfile,
}: {
  userProfile: UserProfile;
  refreshProfile: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(userProfile.displayName || "");
  const [username, setUsername] = useState(userProfile.username || "");
  const [phone, setPhone] = useState(userProfile.phone || "");
  const [upiId, setUpiId] = useState(userProfile.upiId || "");
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>(
    userProfile.preferredCurrency || "INR"
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      toast.error("Display name cannot be empty.");
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile(userProfile.uid, {
        displayName,
        username: username.trim() || undefined,
        email: userProfile.email,
        phone,
        upiId,
        preferredCurrency,
      });
      await refreshProfile();
      toast.success("Profile updated!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <UserAvatar
          name={userProfile.displayName || "Friend"}
          photoURL={userProfile.photoURL}
          size="lg"
        />
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {userProfile.displayName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {userProfile.email}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Display Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Username (Optional, for login & invites)
            </label>
            <input
              type="text"
              placeholder="e.g. sivakumar23"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Gmail Address (Read-only)
          </label>
          <input
            type="email"
            disabled
            value={userProfile.email || ""}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300"
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            To switch Gmail accounts, click Sign out and choose another Google account.
            To change a trip&apos;s Primary Admin email, have that Gmail join the trip and
            use <strong>Transfer Primary</strong> in the trip&apos;s Members tab.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Phone / WhatsApp (Optional)
            </label>
            <input
              type="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              UPI ID (Optional, for settlements)
            </label>
            <input
              type="text"
              placeholder="name@okicici"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Preferred Default Currency
          </label>
          <select
            value={preferredCurrency}
            onChange={(e) => setPreferredCurrency(e.target.value as CurrencyCode)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} — {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ProfilePage() {
  const { userProfile, refreshProfile } = useAuth();

  return (
    <AppShell
      title="Your Profile"
      subtitle="Synced with your Google account and shared across your trips."
    >
      {userProfile ? (
        <ProfileForm
          key={`${userProfile.uid}-${userProfile.updatedAt}`}
          userProfile={userProfile}
          refreshProfile={refreshProfile}
        />
      ) : null}
    </AppShell>
  );
}
