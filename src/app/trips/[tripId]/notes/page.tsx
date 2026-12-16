"use client";

import React, { useState } from "react";
import {
  Bell,
  Calculator,
  Edit3,
  PlusCircle,
  StickyNote,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTripExtras } from "@/hooks/useTripExtras";
import { TripShell } from "@/components/trips/TripShell";
import { TripCalculator } from "@/components/notes/TripCalculator";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import {
  createTripReminder,
  deleteTripNote,
  deleteTripReminder,
  saveTripNote,
} from "@/lib/firestore";
import { formatDisplayDate } from "@/utils/dates";
import type { NoteCategory, Trip, TripMember, TripNote, UserProfile } from "@/types";

const NOTE_CATEGORIES: Array<{ value: NoteCategory; label: string }> = [
  { value: "packing_list", label: "Packing List" },
  { value: "travel_instructions", label: "Travel Instructions" },
  { value: "addresses", label: "Addresses" },
  { value: "emergency_contacts", label: "Emergency Contacts" },
  { value: "general", label: "General Notes" },
];

function getNoteCategoryLabel(cat: NoteCategory): string {
  return NOTE_CATEGORIES.find((c) => c.value === cat)?.label || "General Notes";
}

function NotesWorkspace({
  trip,
  members,
  currentUser,
  isTripAdmin,
}: {
  trip: Trip;
  members: TripMember[];
  currentUser: UserProfile;
  isTripAdmin: boolean;
}) {
  const { notes, reminders, loading, error } = useTripExtras(trip.id, true);
  const [tab, setTab] = useState<"notes" | "reminders" | "calculator">("notes");

  // Note form state
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [editingNote, setEditingNote] = useState<TripNote | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteCategory, setNoteCategory] = useState<NoteCategory>("packing_list");
  const [noteContent, setNoteContent] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Reminder form state
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [remTitle, setRemTitle] = useState("");
  const [remDesc, setRemDesc] = useState("");
  const [remDate, setRemDate] = useState(trip.startDate || new Date().toISOString().slice(0, 10));
  const [remTime, setRemTime] = useState("09:00");
  const [remTarget, setRemTarget] = useState<"everyone" | "selected">("everyone");
  const [remMemberIds, setRemMemberIds] = useState<string[]>(members.map((m) => m.uid));
  const [savingRem, setSavingRem] = useState(false);

  if (loading) return <LoadingState message="Loading notes and reminders..." />;
  if (error) return <ErrorState message={error} />;

  const openNoteForm = (note?: TripNote) => {
    if (note) {
      setEditingNote(note);
      setNoteTitle(note.title);
      setNoteCategory(note.category);
      setNoteContent(note.content);
    } else {
      setEditingNote(null);
      setNoteTitle("");
      setNoteCategory("packing_list");
      setNoteContent("");
    }
    setShowNoteForm(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) {
      toast.error("Please fill in both note title and content.");
      return;
    }
    setSavingNote(true);
    try {
      await saveTripNote(
        trip.id,
        {
          id: editingNote?.id,
          title: noteTitle,
          category: noteCategory,
          content: noteContent,
        },
        currentUser
      );
      toast.success(editingNote ? "Note updated." : "Note added!");
      setShowNoteForm(false);
      setEditingNote(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save note.");
    } finally {
      setSavingNote(false);
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDate || !remTime) {
      toast.error("Reminder title, date, and time are required.");
      return;
    }
    if (remTarget === "selected" && remMemberIds.length === 0) {
      toast.error("Select at least one friend for this reminder.");
      return;
    }

    setSavingRem(true);
    try {
      await createTripReminder(
        trip,
        members,
        {
          title: remTitle,
          description: remDesc,
          date: remDate,
          time: remTime,
          targetType: remTarget,
          targetMemberIds: remMemberIds,
        },
        currentUser
      );
      toast.success("Reminder created and sent to in-app notifications!");
      setRemTitle("");
      setRemDesc("");
      setShowReminderForm(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create reminder.");
    } finally {
      setSavingRem(false);
    }
  };

  const toggleRemMember = (uid: string) => {
    setRemMemberIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "notes"
                ? "bg-blue-900 text-white dark:bg-blue-600"
                : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            Notes & Packing ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("reminders")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "reminders"
                ? "bg-blue-900 text-white dark:bg-blue-600"
                : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            Reminders ({reminders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("calculator")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "calculator"
                ? "bg-blue-900 text-white dark:bg-blue-600"
                : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            Trip Calculator
          </button>
        </div>

        {tab === "notes" ? (
          <button
            type="button"
            onClick={() => openNoteForm()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
          >
            <PlusCircle className="h-4 w-4" />
            Add Note
          </button>
        ) : tab === "reminders" ? (
          <button
            type="button"
            onClick={() => setShowReminderForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
          >
            <PlusCircle className="h-4 w-4" />
            Add Reminder
          </button>
        ) : null}
      </div>

      {/* NOTES TAB */}
      {tab === "notes" ? (
        <div className="space-y-4">
          {showNoteForm ? (
            <form
              onSubmit={handleSaveNote}
              className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900 dark:bg-slate-900"
            >
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNoteCategory("packing_list");
                    setNoteTitle("Essentials Packing Checklist");
                    setNoteContent(
                      "- Original ID / Aadhaar / Passport\n- Power bank & charger\n- Sunscreen & sunglasses\n- Basic medicines\n- Reusable water bottle"
                    );
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Use Packing List Template
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteCategory("emergency_contacts");
                    setNoteTitle("Emergency & Hotel Contacts");
                    setNoteContent(
                      "- Hotel Front Desk:\n- Local Cab Driver:\n- Tour Coordinator:\n- Emergency Helpline: 112"
                    );
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Use Emergency Contacts Template
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Category
                  </label>
                  <select
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value as NoteCategory)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {NOTE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Content *
                </label>
                <textarea
                  rows={5}
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowNoteForm(false);
                    setEditingNote(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="rounded-xl bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                >
                  {savingNote ? "Saving..." : editingNote ? "Update Note" : "Save Note"}
                </button>
              </div>
            </form>
          ) : null}

          {notes.length === 0 ? (
            <EmptyState
              title="No trip notes yet"
              description="Add a shared packing list, hotel address, travel instructions, or emergency contacts."
              icon={<StickyNote className="h-6 w-6" />}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {notes.map((note) => {
                const canDelete = note.updatedBy === currentUser.uid || isTripAdmin;
                return (
                  <div
                    key={note.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          {getNoteCategoryLabel(note.category)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Updated by {note.updatedByName}
                        </span>
                      </div>
                      <h4 className="mt-2.5 text-base font-bold text-slate-900 dark:text-white">
                        {note.title}
                      </h4>
                      <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {note.content}
                      </pre>
                    </div>

                    <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => openNoteForm(note)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      {canDelete ? (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete note "${note.title}"?`)) return;
                            await deleteTripNote(trip.id, note.id);
                            toast.success("Note deleted.");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* REMINDERS TAB */}
      {tab === "reminders" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            Reminders appear on the trip schedule and notify friends inside the app (and via
            browser notifications while the browser tab is open).
          </div>

          {showReminderForm ? (
            <form
              onSubmit={handleCreateReminder}
              className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900 dark:bg-slate-900"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Reminder Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Web Check-in & Carry Original ID"
                    value={remTitle}
                    onChange={(e) => setRemTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={remDate}
                    onChange={(e) => setRemDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={remTime}
                    onChange={(e) => setRemTime(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Notify Who?
                  </label>
                  <select
                    value={remTarget}
                    onChange={(e) =>
                      setRemTarget(e.target.value as "everyone" | "selected")
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="everyone">Everyone in Trip</option>
                    <option value="selected">Selected Friends</option>
                  </select>
                </div>
              </div>

              {remTarget === "selected" ? (
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => (
                    <label
                      key={m.uid}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={remMemberIds.includes(m.uid)}
                        onChange={() => toggleRemMember(m.uid)}
                      />
                      {m.displayName}
                    </label>
                  ))}
                </div>
              ) : null}

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Extra details..."
                  value={remDesc}
                  onChange={(e) => setRemDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReminderForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRem}
                  className="rounded-xl bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                >
                  {savingRem ? "Saving..." : "Save Reminder"}
                </button>
              </div>
            </form>
          ) : null}

          {reminders.length === 0 ? (
            <EmptyState
              title="No reminders scheduled"
              description="Create departure reminders, payment reminders, or check-in checklists."
              icon={<Bell className="h-6 w-6" />}
            />
          ) : (
            <div className="space-y-3">
              {reminders.map((rem) => {
                const canDelete = rem.createdBy === currentUser.uid || isTripAdmin;
                return (
                  <div
                    key={rem.id}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          {formatDisplayDate(rem.date)} at {rem.time}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {rem.targetType === "everyone"
                            ? "Everyone"
                            : `${rem.targetMemberIds.length} selected`}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                        {rem.title}
                      </h4>
                      {rem.description ? (
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {rem.description}
                        </p>
                      ) : null}
                    </div>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm("Delete this reminder?")) return;
                          await deleteTripReminder(trip.id, rem.id);
                          toast.success("Reminder deleted.");
                        }}
                        className="self-start rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 sm:self-center dark:border-red-900 dark:text-red-300"
                        aria-label="Delete reminder"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* CALCULATOR TAB */}
      {tab === "calculator" ? (
        <TripCalculator
          currency={trip.currency}
          defaultFriendsCount={members.length}
          defaultBudgetPaise={trip.estimatedBudgetPaise}
        />
      ) : null}
    </div>
  );
}

export default function TripNotesPage() {
  const { userProfile } = useAuth();

  return (
    <TripShell subtitle="Shared packing lists, instructions, reminders, and trip calculator.">
      {({ trip, members, isTripAdmin }) =>
        userProfile ? (
          <NotesWorkspace
            trip={trip}
            members={members}
            currentUser={userProfile}
            isTripAdmin={isTripAdmin}
          />
        ) : null
      }
    </TripShell>
  );
}
