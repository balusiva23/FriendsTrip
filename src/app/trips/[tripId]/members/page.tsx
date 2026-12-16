"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightLeft,
  Copy,
  Crown,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { TripShell } from "@/components/trips/TripShell";
import { UserAvatar } from "@/components/ui/StateViews";
import {
  leaveTrip,
  regenerateInviteCode,
  removeTripMember,
  transferPrimaryAdmin,
  updateMemberRole,
} from "@/lib/firestore";
import { formatDisplayDate } from "@/utils/dates";

export default function TripMembersPage() {
  const router = useRouter();
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  return (
    <TripShell subtitle="Manage friends, roles, and private invitation codes.">
      {({ trip, members, myMember, isPrimaryAdmin, isTripAdmin }) => {
        const inviteUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}/trips?join=${trip.inviteCode}`
            : `/trips?join=${trip.inviteCode}`;

        const handleCopyInvite = async () => {
          await navigator.clipboard.writeText(inviteUrl);
          toast.success("Invite link copied!");
        };

        const handleRegenerateCode = async () => {
          const ok = window.confirm(
            "Generate a new invitation code? The previous code will stop working immediately."
          );
          if (!ok) return;
          setRegenerating(true);
          try {
            const newCode = await regenerateInviteCode(trip, myMember.uid);
            toast.success(`New invitation code: ${newCode}`);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to regenerate code.");
          } finally {
            setRegenerating(false);
          }
        };

        const handleToggleCoAdmin = async (targetUid: string, currentRole: string) => {
          const nextRole = currentRole === "co_admin" ? "member" : "co_admin";
          setBusyUid(targetUid);
          try {
            await updateMemberRole(trip.id, targetUid, nextRole);
            toast.success(
              nextRole === "co_admin" ? "Promoted to Co-Admin." : "Changed role to Member."
            );
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to update role.");
          } finally {
            setBusyUid(null);
          }
        };

        const handleTransferPrimary = async (targetUid: string, targetName: string) => {
          const ok = window.confirm(
            `Transfer Primary Admin role to ${targetName}? You will become a Co-Admin.`
          );
          if (!ok) return;
          setBusyUid(targetUid);
          try {
            await transferPrimaryAdmin(trip.id, myMember.uid, targetUid);
            toast.success(`${targetName} is now the Primary Admin.`);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Transfer failed.");
          } finally {
            setBusyUid(null);
          }
        };

        const handleRemoveMember = async (targetUid: string, targetName: string) => {
          const ok = window.confirm(
            `Remove ${targetName} from "${trip.name}"? They will lose access to this trip.`
          );
          if (!ok) return;
          setBusyUid(targetUid);
          try {
            await removeTripMember(trip.id, targetUid, members.length);
            toast.success(`${targetName} was removed from the trip.`);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not remove member.");
          } finally {
            setBusyUid(null);
          }
        };

        const handleLeaveTrip = async () => {
          const ok = window.confirm(`Leave "${trip.name}"?`);
          if (!ok) return;
          setBusyUid(myMember.uid);
          try {
            await leaveTrip(trip.id, myMember.uid, members.length);
            toast.success("You left the trip.");
            router.push("/trips");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not leave trip.");
          } finally {
            setBusyUid(null);
          }
        };

        return (
          <div className="space-y-6">
            {/* Invitation card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Trip Invitation Code
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Share this private code or link with friends so they can sign in with
                    Gmail and join.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-mono text-sm font-bold tracking-widest text-blue-900 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300">
                    {trip.inviteCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Invite Link
                  </button>
                  {isTripAdmin ? (
                    <button
                      type="button"
                      onClick={handleRegenerateCode}
                      disabled={regenerating}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
                      Regenerate
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Members list */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Trip Members ({members.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Every trip always has at least one Primary Admin. Permissions are
                    enforced by Firestore security rules.
                  </p>
                </div>
                {!isPrimaryAdmin ? (
                  <button
                    type="button"
                    onClick={handleLeaveTrip}
                    disabled={busyUid === myMember.uid}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Leave Trip
                  </button>
                ) : null}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((member) => {
                  const isSelf = member.uid === myMember.uid;
                  const roleBadge =
                    member.role === "primary_admin" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                        <Crown className="h-3 w-3" />
                        Primary Admin
                      </span>
                    ) : member.role === "co_admin" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-900 dark:bg-blue-950 dark:text-blue-300">
                        <ShieldCheck className="h-3 w-3" />
                        Co-Admin
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <UserCheck className="h-3 w-3" />
                        Member
                      </span>
                    );

                  return (
                    <div
                      key={member.uid}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={member.displayName}
                          photoURL={member.photoURL}
                          size="md"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {member.displayName}
                              {isSelf ? " (You)" : ""}
                            </p>
                            {roleBadge}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {member.email} • Joined {formatDisplayDate(member.joinedAt.slice(0, 10))}
                          </p>
                        </div>
                      </div>

                      {isPrimaryAdmin && !isSelf ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyUid === member.uid}
                            onClick={() => handleToggleCoAdmin(member.uid, member.role)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
                          >
                            {member.role === "co_admin" ? "Demote to Member" : "Make Co-Admin"}
                          </button>
                          <button
                            type="button"
                            disabled={busyUid === member.uid}
                            onClick={() =>
                              handleTransferPrimary(member.uid, member.displayName)
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            Transfer Primary
                          </button>
                          <button
                            type="button"
                            disabled={busyUid === member.uid}
                            onClick={() =>
                              handleRemoveMember(member.uid, member.displayName)
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      }}
    </TripShell>
  );
}
