"use client";

import React, { useState } from "react";
import {
  Download,
  ExternalLink,
  Eye,
  FileText,
  HardDrive,
  Info,
  Link2,
  MessageCircle,
  PlusCircle,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTripExtras } from "@/hooks/useTripExtras";
import { TripShell } from "@/components/trips/TripShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { addTripDocument, deleteTripDocument } from "@/lib/firestore";
import { formatDisplayDate } from "@/utils/dates";
import type { DocumentCategory, Trip, TripDocument, UserProfile } from "@/types";

const DOCUMENT_CATEGORIES: Array<{ value: DocumentCategory; label: string }> = [
  { value: "flight_ticket", label: "Flight Tickets" },
  { value: "train_ticket", label: "Train Tickets" },
  { value: "bus_ticket", label: "Bus Tickets" },
  { value: "hotel_confirmation", label: "Hotel Confirmations" },
  { value: "agency_document", label: "Agency Documents" },
  { value: "receipt", label: "Receipts" },
  { value: "other", label: "Other Files" },
];

function getDocCategoryLabel(cat: DocumentCategory): string {
  return DOCUMENT_CATEGORIES.find((c) => c.value === cat)?.label || "Other Files";
}

// Lightweight IndexedDB helper for local-only files (never claimed as cloud-backed up)
const IDB_NAME = "friendstrip_local_files";
const IDB_STORE = "files";

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveLocalBlob(docId: string, file: File): Promise<void> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(file, docId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getLocalBlob(docId: string): Promise<Blob | null> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(docId);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
}

function DocumentsContent({
  trip,
  currentUser,
  isTripAdmin,
}: {
  trip: Trip;
  currentUser: UserProfile;
  isTripAdmin: boolean;
}) {
  const { documents, loading, error } = useTripExtras(trip.id, true);
  const [filterCat, setFilterCat] = useState<DocumentCategory | "all">("all");
  const [showForm, setShowForm] = useState(false);

  const [mode, setMode] = useState<"external_link" | "local_only">("external_link");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DocumentCategory>("flight_ticket");
  const [url, setUrl] = useState("");
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    isImage: boolean;
  } | null>(null);

  if (loading) return <LoadingState message="Loading trip documents..." />;
  if (error) return <ErrorState message={error} />;

  const filtered =
    filterCat === "all"
      ? documents
      : documents.filter((d) => d.category === filterCat);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a document title.");
      return;
    }

    if (mode === "external_link") {
      if (
        !url.trim().startsWith("http://") &&
        !url.trim().startsWith("https://")
      ) {
        toast.error("Enter a valid http:// or https:// link.");
        return;
      }
    } else if (!localFile) {
      toast.error("Please choose a file from your device.");
      return;
    }

    setSaving(true);
    try {
      const docId = await addTripDocument(
        trip.id,
        {
          title,
          category,
          url: mode === "external_link" ? url : "",
          fileName: mode === "local_only" && localFile ? localFile.name : title,
          storageMode: mode,
          notes,
        },
        currentUser
      );

      if (mode === "local_only" && localFile) {
        await saveLocalBlob(docId, localFile);
        toast.success(
          "Saved locally in this browser (note: local files are NOT cloud-backed up)."
        );
      } else {
        toast.success("Document link shared with the trip group!");
      }

      setTitle("");
      setUrl("");
      setLocalFile(null);
      setNotes("");
      setShowForm(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save document.");
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewOrDownload = async (
    docItem: TripDocument,
    action: "preview" | "download"
  ) => {
    if (docItem.storageMode === "external_link") {
      if (action === "download") {
        window.open(docItem.url, "_blank", "noopener,noreferrer");
      } else {
        const lower = docItem.url.toLowerCase();
        const isImg = /\.(png|jpe?g|webp|gif)(\?|$)/.test(lower);
        setPreviewDoc({ title: docItem.title, url: docItem.url, isImage: isImg });
      }
      return;
    }

    try {
      const blob = await getLocalBlob(docItem.id);
      if (!blob) {
        toast.error(
          "This file was saved only on another device/browser and is not stored in the cloud."
        );
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      if (action === "download") {
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = docItem.fileName || docItem.title;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      } else {
        setPreviewDoc({
          title: docItem.title,
          url: objectUrl,
          isImage: blob.type.startsWith("image/"),
        });
      }
    } catch {
      toast.error("Could not open local file from browser storage.");
    }
  };

  const handleShareWhatsApp = (docItem: TripDocument) => {
    if (docItem.storageMode !== "external_link" || !docItem.url) {
      toast.info("Local-only files do not have a cloud link to share.");
      return;
    }
    const text = `${trip.name} — ${docItem.title} (${getDocCategoryLabel(docItem.category)}):\n${docItem.url}`;
    if (!window.confirm("Open WhatsApp to share this document link?")) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="space-y-5">
      {/* Free-tier transparency notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <p>
          <strong>₹0 Free-Tier Storage Alternative:</strong> Because Firebase Cloud
          Storage requires the paid Blaze billing plan, use{" "}
          <strong>Shareable Links</strong> (Google Drive / Dropbox / ticket links) so all
          friends can open them from any device. Files added with{" "}
          <strong>This Device Only</strong> stay strictly in this browser and are{" "}
          <strong>not</strong> automatically backed up to the cloud.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterCat("all")}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              filterCat === "all"
                ? "bg-blue-900 text-white dark:bg-blue-600"
                : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            All ({documents.length})
          </button>
          {DOCUMENT_CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setFilterCat(c.value)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                filterCat === c.value
                  ? "bg-blue-900 text-white dark:bg-blue-600"
                  : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
        >
          <PlusCircle className="h-4 w-4" />
          Add Document
        </button>
      </div>

      {showForm ? (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900 dark:bg-slate-900"
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode("external_link")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                mode === "external_link"
                  ? "bg-blue-900 text-white dark:bg-blue-600"
                  : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Shareable Link (Everyone Can Open)
            </button>
            <button
              type="button"
              onClick={() => setMode("local_only")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                mode === "local_only"
                  ? "bg-blue-900 text-white dark:bg-blue-600"
                  : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" />
              This Device Only (Local Browser)
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Document Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Indigo Flight Tickets (DEL -> IXZ)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {mode === "external_link" ? (
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Document URL (Google Drive / PDF / Image Link) *
                </label>
                <input
                  key="doc-url-input"
                  type="url"
                  required
                  placeholder="https://drive.google.com/file/d/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            ) : (
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Choose File (Stored Only on This Device/Browser) *
                </label>
                <input
                  key="doc-file-input"
                  type="file"
                  required
                  onChange={(e) => setLocalFile(e.target.files?.[0] || null)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="PNR number, check-in desk, or remarks..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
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
              disabled={saving}
              className="rounded-xl bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
            >
              {saving ? "Saving..." : "Save Document"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Preview Modal */}
      {previewDoc ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {previewDoc.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewDoc.isImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewDoc.url}
                alt={previewDoc.title}
                className="max-h-[65vh] w-full rounded-xl object-contain"
              />
            ) : (
              <div className="space-y-3 rounded-xl bg-slate-50 p-6 text-center dark:bg-slate-800">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  External links like Google Drive or PDFs open cleanly in a new tab.
                </p>
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Document
                </a>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          title="No documents added yet"
          description="Save flight tickets, train/bus passes, hotel confirmations, and receipts here."
          icon={<FileText className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((docItem) => {
            const canDelete = docItem.uploadedBy === currentUser.uid || isTripAdmin;
            return (
              <div
                key={docItem.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      {getDocCategoryLabel(docItem.category)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        docItem.storageMode === "local_only"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      }`}
                    >
                      {docItem.storageMode === "local_only"
                        ? "Local Only (Not Cloud Backed Up)"
                        : "Shared Link"}
                    </span>
                  </div>

                  <h4 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">
                    {docItem.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Added by {docItem.uploadedByName} •{" "}
                    {formatDisplayDate(docItem.uploadedAt.slice(0, 10))}
                  </p>
                  {docItem.notes ? (
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                      {docItem.notes}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handlePreviewOrDownload(docItem, "preview")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePreviewOrDownload(docItem, "download")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                  {docItem.storageMode === "external_link" ? (
                    <button
                      type="button"
                      onClick={() => handleShareWhatsApp(docItem)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Remove "${docItem.title}"?`)) return;
                        await deleteTripDocument(trip.id, docItem.id);
                        toast.success("Document removed.");
                      }}
                      className="ml-auto rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                      aria-label="Delete document"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function TripDocumentsPage() {
  const { userProfile } = useAuth();

  return (
    <TripShell subtitle="Flight, train, bus tickets, hotel confirmations, and receipts.">
      {({ trip, isTripAdmin }) =>
        userProfile ? (
          <DocumentsContent
            trip={trip}
            currentUser={userProfile}
            isTripAdmin={isTripAdmin}
          />
        ) : null
      }
    </TripShell>
  );
}
