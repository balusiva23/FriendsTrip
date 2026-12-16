"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Megaphone,
  MessageCircle,
  Pin,
  PinOff,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { TripShell } from "@/components/trips/TripShell";
import { EmptyState } from "@/components/ui/StateViews";
import {
  createAnnouncement,
  deleteAnnouncement,
  markAnnouncementRead,
  togglePinAnnouncement,
} from "@/lib/firestore";
import type { Announcement, Trip, TripMember, UserProfile } from "@/types";

const QUICK_TEMPLATES = [
  "Flight ticket confirmed",
  "Hotel booked",
  "Payment deadline reminder",
  "Departure time changed",
];

function UpdatesContent({
  trip,
  members,
  announcements,
  currentUser,
  isTripAdmin,
}: {
  trip: Trip;
  members: TripMember[];
  announcements: Announcement[];
  currentUser: UserProfile;
  isTripAdmin: boolean;
}) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isImportant, setIsImportant] = useState(true);
  const [isPinned, setIsPinned] = useState(false);
  const [notifyAll, setNotifyAll] = useState(true);
  const [publishing, setPublishing] = useState(false);

  const memberNameById = new Map(members.map((m) => [m.uid, m.displayName]));

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.error("Both title and update details are required.");
      return;
    }
    setPublishing(true);
    try {
      await createAnnouncement(trip, currentUser, members, {
        title,
        body,
        isImportant,
        isPinned,
        notifyAll,
      });
      toast.success("Update published!");
      setTitle("");
      setBody("");
      setShowForm(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish update.");
    } finally {
      setPublishing(false);
    }
  };

  const shareAnnouncementWhatsApp = (ann: Announcement) => {
    const text = `*${trip.name} — Important Update*\n\n*${ann.title}*\n${ann.body}`;
    if (!window.confirm("Open WhatsApp to share this announcement with your friends?")) {
      return;
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Megaphone className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            Official Trip Announcements
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kept separate from casual chat so confirmed bookings and deadlines are never
            lost.
          </p>
        </div>

        {isTripAdmin ? (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
          >
            <PlusCircle className="h-4 w-4" />
            Publish Update
          </button>
        ) : null}
      </div>

      {showForm && isTripAdmin ? (
        <form
          onSubmit={handlePublish}
          className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900 dark:bg-slate-900"
        >
          <div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Quick Templates
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => setTitle(tpl)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {tpl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Update Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Indigo Flight Confirmed — Terminal 2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Details *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Reporting time, PNR info, hotel address, or payment instructions..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isImportant}
                onChange={(e) => setIsImportant(e.target.checked)}
              />
              Mark as Important
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
              />
              Pin to top
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={notifyAll}
                onChange={(e) => setNotifyAll(e.target.checked)}
              />
              Notify all members
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={publishing}
              className="rounded-xl bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
            >
              {publishing ? "Publishing..." : "Publish Update"}
            </button>
          </div>
        </form>
      ) : null}

      {announcements.length === 0 ? (
        <EmptyState
          title="No updates posted yet"
          description={
            isTripAdmin
              ? "Publish key updates like flight confirmations, hotel check-in details, or payment deadlines."
              : "Admins and Co-Admins will post confirmed bookings and important trip updates here."
          }
          icon={<BellRing className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => {
            const hasRead = ann.readBy?.includes(currentUser.uid);
            const readerNames = (ann.readBy || [])
              .map((uid) => memberNameById.get(uid))
              .filter(Boolean);

            return (
              <div
                key={ann.id}
                className={`rounded-2xl border p-5 shadow-sm ${
                  ann.isImportant
                    ? "border-blue-200 bg-white dark:border-blue-900 dark:bg-slate-900"
                    : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {ann.isPinned ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                          <Pin className="h-3 w-3" />
                          Pinned
                        </span>
                      ) : null}
                      {ann.isImportant ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                          <AlertTriangle className="h-3 w-3" />
                          Important
                        </span>
                      ) : null}
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Posted by {ann.createdByName} •{" "}
                        {new Date(ann.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {ann.title}
                    </h3>
                    <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                      {ann.body}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!hasRead ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await markAnnouncementRead(trip.id, ann.id, currentUser.uid);
                          toast.success("Marked as read.");
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Read
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Read
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => shareAnnouncementWhatsApp(ann)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </button>
                    {isTripAdmin ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            togglePinAnnouncement(trip.id, ann.id, !ann.isPinned)
                          }
                          className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                          title={ann.isPinned ? "Unpin" : "Pin"}
                        >
                          {ann.isPinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm("Delete this announcement?")) return;
                            await deleteAnnouncement(trip.id, ann.id);
                            toast.success("Update deleted.");
                          }}
                          className="rounded-xl border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Read by {ann.readBy?.length || 0} of {members.length} friends
                  {readerNames.length > 0 ? ` (${readerNames.join(", ")})` : ""}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function TripUpdatesPage() {
  const { userProfile } = useAuth();

  return (
    <TripShell subtitle="Important trip announcements, confirmations, and read receipts.">
      {({ trip, members, announcements, isTripAdmin }) =>
        userProfile ? (
          <UpdatesContent
            trip={trip}
            members={members}
            announcements={announcements}
            currentUser={userProfile}
            isTripAdmin={isTripAdmin}
          />
        ) : null
      }
    </TripShell>
  );
}
