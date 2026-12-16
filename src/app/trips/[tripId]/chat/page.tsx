"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Edit3,
  ExternalLink,
  Info,
  Link2,
  MessageSquare,
  Pin,
  PinOff,
  Reply,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTripChat } from "@/hooks/useTripChat";
import { TripShell } from "@/components/trips/TripShell";
import { EmptyState, ErrorState, LoadingState, UserAvatar } from "@/components/ui/StateViews";
import {
  editChatMessage,
  hardDeleteChatMessage,
  sendChatMessage,
  softDeleteChatMessage,
  togglePinChatMessage,
} from "@/lib/firestore";
import type { ChatMessage, Trip, TripMember, UserProfile } from "@/types";

function TripChatBoard({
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
  const { messages, loading, error } = useTripChat(trip.id, true);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [showAttachment, setShowAttachment] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentType, setAttachmentType] = useState<"image" | "document">("document");
  const [notifyMembers, setNotifyMembers] = useState(false);
  const [sending, setSending] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || messages.length === 0) return;
    const key = `friendstrip-chat-read-${trip.id}-${currentUser.uid}`;
    const latestTs = messages[messages.length - 1].createdAt;
    if (window.localStorage.getItem(key) !== latestTs) {
      window.localStorage.setItem(key, latestTs);
      window.dispatchEvent(new Event("friendstrip-chat-read"));
    }
  }, [messages, trip.id, currentUser.uid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.isPinned && !m.isDeleted),
    [messages]
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !attachmentUrl.trim()) return;
    if (
      attachmentUrl.trim() &&
      !attachmentUrl.trim().startsWith("http://") &&
      !attachmentUrl.trim().startsWith("https://")
    ) {
      toast.error("Attachment URL must start with http:// or https://");
      return;
    }

    setSending(true);
    try {
      await sendChatMessage(trip, currentUser, members, {
        text: text.trim() || attachmentName.trim() || "Shared a link",
        attachmentUrl,
        attachmentName,
        attachmentType,
        replyTo,
        notifyMembers,
      });
      setText("");
      setReplyTo(null);
      setAttachmentUrl("");
      setAttachmentName("");
      setShowAttachment(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (msgId: string) => {
    if (!editingText.trim()) return;
    try {
      await editChatMessage(trip.id, msgId, editingText);
      setEditingId(null);
      setEditingText("");
      toast.success("Message updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not edit message.");
    }
  };

  if (loading) return <LoadingState message="Loading group chat..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      {/* Free-tier transparency notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
        <p>
          <strong>₹0 Spark Plan Chat:</strong> Real-time text messages, replies, and
          pinned messages are powered by Firestore. Because direct media/audio file
          hosting in Firebase Storage requires the Blaze billing plan, you can attach
          shareable image or document links (e.g., Google Drive) instead.
        </p>
      </div>

      {/* Pinned Banner */}
      {pinnedMessages.length > 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 dark:border-amber-900 dark:bg-amber-950/40">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-300">
            <Pin className="h-3.5 w-3.5" />
            Pinned Messages ({pinnedMessages.length})
          </p>
          <div className="mt-2 space-y-1.5">
            {pinnedMessages.map((pm) => (
              <div
                key={pm.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 text-xs dark:bg-slate-900/70"
              >
                <span className="truncate text-slate-800 dark:text-slate-200">
                  <strong>{pm.senderName}:</strong> {pm.text}
                </span>
                {isTripAdmin ? (
                  <button
                    type="button"
                    onClick={() => togglePinChatMessage(trip.id, pm.id, false)}
                    className="shrink-0 text-[11px] font-semibold text-amber-800 hover:underline dark:text-amber-300"
                  >
                    Unpin
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Messages Container */}
      <div className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <EmptyState
              title="No messages yet"
              description="Say hello to your travel group and start planning together!"
              icon={<MessageSquare className="h-6 w-6" />}
            />
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderId === currentUser.uid;
              const isEditing = editingId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${isMine ? "flex-row-reverse" : "flex-row"}`}
                >
                  <UserAvatar
                    name={msg.senderName}
                    photoURL={msg.senderPhotoURL}
                    size="sm"
                  />
                  <div
                    className={`max-w-[82%] space-y-1 sm:max-w-[70%] ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 ${
                        isMine ? "justify-end" : "justify-start"
                      }`}
                    >
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {isMine ? "You" : msg.senderName}
                      </span>
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {msg.isEdited && !msg.isDeleted ? (
                        <span className="italic">(edited)</span>
                      ) : null}
                    </div>

                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                        msg.isDeleted
                          ? "border border-slate-200 bg-slate-100 italic text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                          : isMine
                          ? "bg-blue-900 text-white dark:bg-blue-600"
                          : "border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      {msg.replyToText && !msg.isDeleted ? (
                        <div
                          className={`mb-2 rounded-lg border-l-2 px-2.5 py-1 text-xs ${
                            isMine
                              ? "border-blue-300 bg-white/10 text-blue-100"
                              : "border-blue-600 bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          <p className="font-semibold">{msg.replyToSenderName}</p>
                          <p className="truncate">{msg.replyToText}</p>
                        </div>
                      ) : null}

                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(msg.id)}
                            className="rounded-lg bg-emerald-600 p-1.5 text-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg bg-slate-500 p-1.5 text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      )}

                      {msg.attachmentUrl && !msg.isDeleted ? (
                        <a
                          href={msg.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium underline ${
                            isMine
                              ? "bg-white/15 text-white"
                              : "bg-blue-50 text-blue-800 dark:bg-slate-900 dark:text-blue-300"
                          }`}
                        >
                          <ExternalLink className="h-3 w-3" />
                          {msg.attachmentName || "Open Attachment"}
                        </a>
                      ) : null}
                    </div>

                    {!msg.isDeleted && !isEditing ? (
                      <div
                        className={`flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setReplyTo(msg)}
                          className="inline-flex items-center gap-0.5 hover:text-blue-700 dark:hover:text-blue-400"
                        >
                          <Reply className="h-3 w-3" />
                          Reply
                        </button>
                        {isMine ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(msg.id);
                              setEditingText(msg.text);
                            }}
                            className="inline-flex items-center gap-0.5 hover:text-blue-700 dark:hover:text-blue-400"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                        ) : null}
                        {isTripAdmin ? (
                          <button
                            type="button"
                            onClick={() =>
                              togglePinChatMessage(trip.id, msg.id, !msg.isPinned)
                            }
                            className="inline-flex items-center gap-0.5 hover:text-amber-600"
                          >
                            {msg.isPinned ? (
                              <>
                                <PinOff className="h-3 w-3" /> Unpin
                              </>
                            ) : (
                              <>
                                <Pin className="h-3 w-3" /> Pin
                              </>
                            )}
                          </button>
                        ) : null}
                        {isMine || isTripAdmin ? (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm("Delete this message?")) return;
                              if (isMine) {
                                await softDeleteChatMessage(trip.id, msg.id);
                              } else {
                                await hardDeleteChatMessage(trip.id, msg.id);
                              }
                            }}
                            className="inline-flex items-center gap-0.5 hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="border-t border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/90"
        >
          {replyTo ? (
            <div className="mb-2 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs dark:border-blue-900 dark:bg-blue-950/50">
              <span className="truncate text-slate-700 dark:text-slate-200">
                Replying to <strong>{replyTo.senderName}:</strong> {replyTo.text}
              </span>
              <button type="button" onClick={() => setReplyTo(null)}>
                <X className="h-3.5 w-3.5 text-slate-500" />
              </button>
            </div>
          ) : null}

          {showAttachment ? (
            <div className="mb-2 grid gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-3 dark:border-slate-700 dark:bg-slate-800">
              <input
                type="url"
                placeholder="https://drive.google.com/..."
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <input
                type="text"
                placeholder="Label (e.g. Ferry Schedule)"
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <select
                value={attachmentType}
                onChange={(e) =>
                  setAttachmentType(e.target.value as "image" | "document")
                }
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="document">Document Link</option>
                <option value="image">Image Link</option>
              </select>
            </div>
          ) : null}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAttachment((v) => !v)}
              title="Attach link"
              className={`rounded-xl border p-2.5 text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 ${
                showAttachment
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-slate-300 bg-white dark:bg-slate-800"
              }`}
            >
              <Link2 className="h-4 w-4" />
            </button>
            <input
              type="text"
              placeholder="Write a message to your trip group..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              disabled={sending || (!text.trim() && !attachmentUrl.trim())}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>

          <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <input
              type="checkbox"
              checked={notifyMembers}
              onChange={(e) => setNotifyMembers(e.target.checked)}
              className="rounded border-slate-300"
            />
            Also send an in-app notification alert to all trip friends
          </label>
        </form>
      </div>
    </div>
  );
}

export default function TripChatPage() {
  const { userProfile } = useAuth();

  return (
    <TripShell subtitle="Real-time group chat for your trip friends.">
      {({ trip, members, isTripAdmin }) =>
        userProfile ? (
          <TripChatBoard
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
