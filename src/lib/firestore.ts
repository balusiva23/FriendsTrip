import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { normalizeUsername } from "@/lib/auth";
import { generateInviteCode, normalizeInviteCode } from "@/utils/invite";
import type {
  AgencyBooking,
  AgencyPaymentInstallment,
  Announcement,
  AppNotification,
  ChatMessage,
  Contribution,
  CurrencyCode,
  DocumentCategory,
  EmailTripInvite,
  Expense,
  ExpenseCategory,
  ExpenseEditHistoryEntry,
  ExpenseSplit,
  NoteCategory,
  PaymentMode,
  Reminder,
  SplitType,
  Trip,
  TripDocument,
  TripInvite,
  TripMember,
  TripNote,
  TripRole,
  UserProfile,
} from "@/types";

export interface CreateTripInput {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  description: string;
  coverImage: string;
  currency: CurrencyCode;
  estimatedBudgetPaise: number;
}

function requireDb() {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firebase is not configured. Check your .env.local values.");
  }
  return db;
}

export async function createTrip(
  input: CreateTripInput,
  creator: UserProfile
): Promise<{ tripId: string; inviteCode: string }> {
  const db = requireDb();
  const now = new Date().toISOString();
  const tripRef = doc(collection(db, "trips"));
  const tripId = tripRef.id;
  const inviteCode = generateInviteCode(8);

  const tripData: Trip = {
    id: tripId,
    name: input.name.trim(),
    destination: input.destination.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    description: input.description.trim(),
    coverImage: input.coverImage.trim(),
    currency: input.currency,
    estimatedBudgetPaise: Math.max(0, Math.round(input.estimatedBudgetPaise)),
    inviteCode,
    inviteActive: true,
    primaryAdminId: creator.uid,
    createdBy: creator.uid,
    memberIds: [creator.uid],
    memberCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  const memberData: TripMember = {
    uid: creator.uid,
    tripId,
    displayName: creator.displayName,
    email: creator.email,
    photoURL: creator.photoURL,
    role: "primary_admin",
    joinedAt: now,
    updatedAt: now,
  };

  const inviteData: TripInvite = {
    code: inviteCode,
    tripId,
    tripName: tripData.name,
    destination: tripData.destination,
    startDate: tripData.startDate,
    endDate: tripData.endDate,
    createdBy: creator.uid,
    isActive: true,
    createdAt: now,
  };

  const batch = writeBatch(db);
  batch.set(tripRef, tripData);
  batch.set(doc(db, "trips", tripId, "members", creator.uid), memberData);
  batch.set(doc(db, "invites", inviteCode), inviteData);
  await batch.commit();

  return { tripId, inviteCode };
}

export async function lookupInviteByCode(rawCode: string): Promise<TripInvite | null> {
  const db = requireDb();
  const code = normalizeInviteCode(rawCode);
  if (!code) return null;

  const snap = await getDoc(doc(db, "invites", code));
  if (!snap.exists()) return null;
  const invite = snap.data() as TripInvite;
  if (!invite.isActive) return null;
  return invite;
}

export async function joinTripWithInvite(
  rawCode: string,
  user: UserProfile
): Promise<{ tripId: string; alreadyMember: boolean }> {
  const db = requireDb();
  const code = normalizeInviteCode(rawCode);
  if (!code) {
    throw new Error("Please enter a valid invitation code.");
  }

  const inviteSnap = await getDoc(doc(db, "invites", code));
  if (!inviteSnap.exists()) {
    throw new Error("No trip found for that invitation code.");
  }

  const invite = inviteSnap.data() as TripInvite;
  if (!invite.isActive) {
    throw new Error("This invitation code has been revoked. Ask your trip admin for a new link.");
  }

  const memberRef = doc(db, "trips", invite.tripId, "members", user.uid);
  const existingMemberSnap = await getDoc(memberRef);
  if (existingMemberSnap.exists()) {
    return { tripId: invite.tripId, alreadyMember: true };
  }

  const now = new Date().toISOString();
  const tripRef = doc(db, "trips", invite.tripId);

  const newMember: TripMember = {
    uid: user.uid,
    tripId: invite.tripId,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    role: "member",
    inviteCode: code,
    joinedAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(memberRef, newMember);
  batch.update(tripRef, {
    memberIds: arrayUnion(user.uid),
    memberCount: increment(1),
    updatedAt: now,
  });
  await batch.commit();

  if (invite.createdBy && invite.createdBy !== user.uid) {
    try {
      const notifRef = doc(collection(db, "users", invite.createdBy, "notifications"));
      const notification: AppNotification = {
        id: notifRef.id,
        userId: invite.createdBy,
        tripId: invite.tripId,
        tripName: invite.tripName,
        type: "member",
        title: `${user.displayName} joined ${invite.tripName}`,
        body: `${user.displayName} joined your trip using an invitation code.`,
        isRead: false,
        link: `/trips/${invite.tripId}/members`,
        createdAt: now,
      };
      await setDoc(notifRef, notification);
    } catch {
      // Non-blocking: joining already succeeded
    }
  }

  return { tripId: invite.tripId, alreadyMember: false };
}

export function subscribeToMyTrips(
  uid: string,
  callback: (trips: Trip[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  const q = query(collection(db, "trips"), where("memberIds", "array-contains", uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const trips = snapshot.docs
        .map((d) => ({ ...(d.data() as Trip), id: d.id }))
        .sort((a, b) => (a.startDate || "").localeCompare(b.startDate || ""));
      callback(trips);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeToTrip(
  tripId: string,
  callback: (trip: Trip | null) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback(null);
    return () => {};
  }

  return onSnapshot(
    doc(db, "trips", tripId),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback({ ...(snap.data() as Trip), id: snap.id });
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeToTripMembers(
  tripId: string,
  callback: (members: TripMember[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  const roleRank: Record<TripRole, number> = {
    primary_admin: 0,
    co_admin: 1,
    member: 2,
  };

  return onSnapshot(
    collection(db, "trips", tripId, "members"),
    (snapshot) => {
      const members = snapshot.docs
        .map((d) => d.data() as TripMember)
        .sort((a, b) => {
          const diff = roleRank[a.role] - roleRank[b.role];
          if (diff !== 0) return diff;
          return a.displayName.localeCompare(b.displayName);
        });
      callback(members);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function updateTripDetails(
  tripId: string,
  updates: Partial<
    Pick<
      Trip,
      | "name"
      | "destination"
      | "startDate"
      | "endDate"
      | "description"
      | "coverImage"
      | "currency"
      | "estimatedBudgetPaise"
    >
  >
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId), {
    ...updates,
    updatedAt: new Date().toISOString(),
  });
}

export async function regenerateInviteCode(
  trip: Trip,
  adminUid: string
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const newCode = generateInviteCode(8);
  const batch = writeBatch(db);

  if (trip.inviteCode) {
    batch.update(doc(db, "invites", trip.inviteCode), {
      isActive: false,
    });
  }

  const newInvite: TripInvite = {
    code: newCode,
    tripId: trip.id,
    tripName: trip.name,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    createdBy: adminUid,
    isActive: true,
    createdAt: now,
  };

  batch.set(doc(db, "invites", newCode), newInvite);
  batch.update(doc(db, "trips", trip.id), {
    inviteCode: newCode,
    inviteActive: true,
    updatedAt: now,
  });

  await batch.commit();
  return newCode;
}

export async function updateMemberRole(
  tripId: string,
  targetUid: string,
  role: "co_admin" | "member"
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId, "members", targetUid), {
    role,
    updatedAt: new Date().toISOString(),
  });
}

export async function transferPrimaryAdmin(
  tripId: string,
  currentPrimaryUid: string,
  targetUid: string
): Promise<void> {
  const db = requireDb();
  if (currentPrimaryUid === targetUid) return;
  const now = new Date().toISOString();

  const batch = writeBatch(db);
  batch.update(doc(db, "trips", tripId), {
    primaryAdminId: targetUid,
    updatedAt: now,
  });
  batch.update(doc(db, "trips", tripId, "members", targetUid), {
    role: "primary_admin",
    updatedAt: now,
  });
  batch.update(doc(db, "trips", tripId, "members", currentPrimaryUid), {
    role: "co_admin",
    updatedAt: now,
  });

  await batch.commit();
}

export async function removeTripMember(
  tripId: string,
  targetUid: string,
  currentMemberCount: number
): Promise<void> {
  const db = requireDb();
  const now = new Date().toISOString();
  const batch = writeBatch(db);

  batch.delete(doc(db, "trips", tripId, "members", targetUid));
  batch.update(doc(db, "trips", tripId), {
    memberIds: arrayRemove(targetUid),
    memberCount: Math.max(1, currentMemberCount - 1),
    updatedAt: now,
  });

  await batch.commit();
}

export async function leaveTrip(
  tripId: string,
  uid: string,
  currentMemberCount: number
): Promise<void> {
  return removeTripMember(tripId, uid, currentMemberCount);
}

export function subscribeToNotifications(
  uid: string,
  callback: (items: AppNotification[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "users", uid, "notifications"),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as AppNotification), id: d.id }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      callback(items);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function markNotificationRead(
  uid: string,
  notificationId: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "users", uid, "notifications", notificationId), {
    isRead: true,
  });
}

export async function markAllNotificationsRead(
  uid: string,
  notificationIds: string[]
): Promise<void> {
  const db = requireDb();
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of notificationIds) {
    batch.update(doc(db, "users", uid, "notifications", id), { isRead: true });
  }
  await batch.commit();
}

export function subscribeToTripExpenses(
  tripId: string,
  callback: (expenses: Expense[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "expenses"),
    (snapshot) => {
      const expenses = snapshot.docs
        .map((d) => ({ ...(d.data() as Expense), id: d.id }))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      callback(expenses);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeToTripAnnouncements(
  tripId: string,
  callback: (announcements: Announcement[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "announcements"),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ ...(d.data() as Announcement), id: d.id }))
        .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt.localeCompare(a.createdAt));
      callback(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function syncMemberDisplayProfile(
  tripId: string,
  profile: UserProfile
): Promise<void> {
  const db = requireDb();
  await setDoc(
    doc(db, "trips", tripId, "members", profile.uid),
    {
      displayName: profile.displayName,
      email: profile.email,
      photoURL: profile.photoURL,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export interface ExpenseInput {
  title: string;
  amountPaise: number;
  category: ExpenseCategory;
  paidBy: string;
  paidByName: string;
  date: string;
  paymentMode: PaymentMode;
  splitType: SplitType;
  includedMemberIds: string[];
  splits: ExpenseSplit[];
  notes: string;
  receiptUrl?: string;
}

export async function addTripExpense(
  tripId: string,
  input: ExpenseInput,
  creator: UserProfile
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const ref = doc(collection(db, "trips", tripId, "expenses"));

  const expense: Expense = {
    id: ref.id,
    tripId,
    title: input.title.trim(),
    amountPaise: Math.round(input.amountPaise),
    category: input.category,
    paidBy: input.paidBy,
    paidByName: input.paidByName,
    date: input.date,
    paymentMode: input.paymentMode,
    splitType: input.splitType,
    includedMemberIds: input.includedMemberIds,
    splits: input.splits,
    notes: input.notes.trim(),
    receiptUrl: input.receiptUrl?.trim() || "",
    createdBy: creator.uid,
    createdAt: now,
    updatedAt: now,
    editHistory: [],
  };

  await setDoc(ref, expense);
  return ref.id;
}

export async function updateTripExpense(
  tripId: string,
  existing: Expense,
  input: ExpenseInput,
  editor: UserProfile
): Promise<void> {
  const db = requireDb();
  const now = new Date().toISOString();

  const changes: string[] = [];
  if (existing.title !== input.title.trim()) {
    changes.push(`Title: "${existing.title}" -> "${input.title.trim()}"`);
  }
  if (existing.amountPaise !== Math.round(input.amountPaise)) {
    changes.push(
      `Amount: ${(existing.amountPaise / 100).toFixed(2)} -> ${(Math.round(input.amountPaise) / 100).toFixed(2)}`
    );
  }
  if (existing.category !== input.category) {
    changes.push(`Category changed`);
  }
  if (existing.paidBy !== input.paidBy) {
    changes.push(`Paid by: ${existing.paidByName} -> ${input.paidByName}`);
  }
  if (existing.splitType !== input.splitType) {
    changes.push(`Split type: ${existing.splitType} -> ${input.splitType}`);
  }
  if (changes.length === 0) {
    changes.push("Updated expense details");
  }

  const entry: ExpenseEditHistoryEntry = {
    editedBy: editor.uid,
    editedByName: editor.displayName,
    editedAt: now,
    summary: changes.join("; "),
  };

  await updateDoc(doc(db, "trips", tripId, "expenses", existing.id), {
    title: input.title.trim(),
    amountPaise: Math.round(input.amountPaise),
    category: input.category,
    paidBy: input.paidBy,
    paidByName: input.paidByName,
    date: input.date,
    paymentMode: input.paymentMode,
    splitType: input.splitType,
    includedMemberIds: input.includedMemberIds,
    splits: input.splits,
    notes: input.notes.trim(),
    receiptUrl: input.receiptUrl?.trim() || "",
    updatedAt: now,
    editHistory: [...(existing.editHistory || []), entry],
  });
}

export async function deleteTripExpense(
  tripId: string,
  expenseId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "expenses", expenseId));
}

export async function recordSettlementPayment(
  tripId: string,
  input: {
    fromUid: string;
    fromName: string;
    toUid: string;
    toName: string;
    amountPaise: number;
    paymentMode: PaymentMode;
  },
  creator: UserProfile
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const ref = doc(collection(db, "trips", tripId, "expenses"));

  const settlementEntry: Expense = {
    id: ref.id,
    tripId,
    title: `Settlement: ${input.fromName} paid ${input.toName}`,
    amountPaise: Math.round(input.amountPaise),
    category: "miscellaneous",
    paidBy: input.fromUid,
    paidByName: input.fromName,
    date: now.slice(0, 10),
    paymentMode: input.paymentMode,
    splitType: "custom",
    includedMemberIds: [input.toUid],
    splits: [{ uid: input.toUid, amountPaise: Math.round(input.amountPaise) }],
    notes: "Recorded settlement payment",
    isSettlement: true,
    createdBy: creator.uid,
    createdAt: now,
    updatedAt: now,
    editHistory: [],
  };

  await setDoc(ref, settlementEntry);
  return ref.id;
}

export function subscribeToTripContributions(
  tripId: string,
  callback: (items: Contribution[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "contributions"),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as Contribution), id: d.id }))
        .sort(
          (a, b) =>
            b.paymentDate.localeCompare(a.paymentDate) ||
            b.createdAt.localeCompare(a.createdAt)
        );
      callback(items);
    },
    (error) => onError?.(error)
  );
}

export interface ContributionInput {
  memberId: string;
  memberName: string;
  amountPaise: number;
  paymentDate: string;
  paymentMode: PaymentMode;
  proofUrl?: string;
  status: "pending" | "verified";
  notes: string;
}

export async function addTripContribution(
  tripId: string,
  input: ContributionInput,
  creator: UserProfile,
  isAdmin: boolean
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const ref = doc(collection(db, "trips", tripId, "contributions"));

  const contribution: Contribution = {
    id: ref.id,
    tripId,
    memberId: input.memberId,
    memberName: input.memberName,
    amountPaise: Math.round(input.amountPaise),
    paymentDate: input.paymentDate,
    paymentMode: input.paymentMode,
    proofUrl: input.proofUrl?.trim() || "",
    status: isAdmin ? input.status : "pending",
    notes: input.notes.trim(),
    createdBy: creator.uid,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(ref, contribution);
  return ref.id;
}

export async function updateContributionStatus(
  tripId: string,
  contributionId: string,
  status: "pending" | "verified"
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId, "contributions", contributionId), {
    status,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteTripContribution(
  tripId: string,
  contributionId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "contributions", contributionId));
}

export function subscribeToAgencyBookings(
  tripId: string,
  callback: (items: AgencyBooking[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "agencyBookings"),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as AgencyBooking), id: d.id }))
        .sort((a, b) => a.deadline.localeCompare(b.deadline));
      callback(items);
    },
    (error) => onError?.(error)
  );
}

export async function createAgencyBooking(
  tripId: string,
  input: {
    agencyName: string;
    packageAmountPaise: number;
    initialAdvancePaise: number;
    deadline: string;
    paymentMode: PaymentMode;
    notes: string;
  },
  creator: UserProfile
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const ref = doc(collection(db, "trips", tripId, "agencyBookings"));
  const pkg = Math.round(input.packageAmountPaise);
  const adv = Math.max(0, Math.round(input.initialAdvancePaise));

  const installments: AgencyPaymentInstallment[] =
    adv > 0
      ? [
          {
            id: `${Date.now()}`,
            amountPaise: adv,
            paidDate: now.slice(0, 10),
            paymentMode: input.paymentMode,
            paidBy: creator.uid,
            paidByName: creator.displayName,
            notes: input.notes.trim() || "Initial advance payment",
          },
        ]
      : [];

  const status: AgencyBooking["status"] =
    adv >= pkg && pkg > 0 ? "paid" : adv > 0 ? "partial" : "pending";

  const booking: AgencyBooking = {
    id: ref.id,
    tripId,
    agencyName: input.agencyName.trim(),
    packageAmountPaise: pkg,
    advancePaidPaise: adv,
    deadline: input.deadline,
    status,
    installments,
    createdBy: creator.uid,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(ref, booking);
  return ref.id;
}

export async function addAgencyInstallment(
  tripId: string,
  booking: AgencyBooking,
  input: {
    amountPaise: number;
    paidDate: string;
    paymentMode: PaymentMode;
    notes: string;
  },
  payer: UserProfile
): Promise<void> {
  const db = requireDb();
  const now = new Date().toISOString();
  const installmentAmount = Math.round(input.amountPaise);
  const newInstallment: AgencyPaymentInstallment = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    amountPaise: installmentAmount,
    paidDate: input.paidDate,
    paymentMode: input.paymentMode,
    paidBy: payer.uid,
    paidByName: payer.displayName,
    notes: input.notes.trim(),
  };

  const nextInstallments = [...(booking.installments || []), newInstallment];
  const nextPaid = nextInstallments.reduce((sum, item) => sum + item.amountPaise, 0);
  const nextStatus: AgencyBooking["status"] =
    nextPaid >= booking.packageAmountPaise && booking.packageAmountPaise > 0
      ? "paid"
      : nextPaid > 0
      ? "partial"
      : "pending";

  await updateDoc(doc(db, "trips", tripId, "agencyBookings", booking.id), {
    installments: nextInstallments,
    advancePaidPaise: nextPaid,
    status: nextStatus,
    updatedAt: now,
  });
}

export async function deleteAgencyBooking(
  tripId: string,
  bookingId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "agencyBookings", bookingId));
}

// ==========================================
// PHASE 3: GROUP CHAT & IMPORTANT UPDATES
// ==========================================

export function subscribeToTripMessages(
  tripId: string,
  callback: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "messages"),
    (snapshot) => {
      const messages = snapshot.docs
        .map((d) => ({ ...(d.data() as ChatMessage), id: d.id }))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      callback(messages);
    },
    (error) => onError?.(error)
  );
}

export async function sendChatMessage(
  trip: Trip,
  sender: UserProfile,
  members: TripMember[],
  input: {
    text: string;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentType?: "image" | "document";
    replyTo?: ChatMessage | null;
    notifyMembers?: boolean;
  }
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const msgRef = doc(collection(db, "trips", trip.id, "messages"));

  const message: ChatMessage = {
    id: msgRef.id,
    tripId: trip.id,
    senderId: sender.uid,
    senderName: sender.displayName,
    senderPhotoURL: sender.photoURL,
    text: input.text.trim(),
    ...(input.attachmentUrl?.trim()
      ? {
          attachmentUrl: input.attachmentUrl.trim(),
          attachmentName: input.attachmentName?.trim() || "Attachment",
          attachmentType: input.attachmentType || "document",
        }
      : {}),
    ...(input.replyTo
      ? {
          replyToId: input.replyTo.id,
          replyToText: input.replyTo.text.slice(0, 120),
          replyToSenderName: input.replyTo.senderName,
        }
      : {}),
    isPinned: false,
    isEdited: false,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(msgRef, message);

  if (input.notifyMembers) {
    for (const m of members) {
      if (m.uid === sender.uid) continue;
      const notifRef = doc(collection(db, "users", m.uid, "notifications"));
      const notif: AppNotification = {
        id: notifRef.id,
        userId: m.uid,
        tripId: trip.id,
        tripName: trip.name,
        type: "message",
        title: `New message in ${trip.name}`,
        body: `${sender.displayName}: ${input.text.trim().slice(0, 90)}`,
        isRead: false,
        link: `/trips/${trip.id}/chat`,
        createdAt: now,
      };
      batch.set(notifRef, notif);
    }
  }

  await batch.commit();
  return msgRef.id;
}

export async function editChatMessage(
  tripId: string,
  messageId: string,
  newText: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId, "messages", messageId), {
    text: newText.trim(),
    isEdited: true,
    updatedAt: new Date().toISOString(),
  });
}

export async function softDeleteChatMessage(
  tripId: string,
  messageId: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId, "messages", messageId), {
    text: "This message was deleted.",
    attachmentUrl: "",
    attachmentName: "",
    isDeleted: true,
    isPinned: false,
    updatedAt: new Date().toISOString(),
  });
}

export async function hardDeleteChatMessage(
  tripId: string,
  messageId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "messages", messageId));
}

export async function togglePinChatMessage(
  tripId: string,
  messageId: string,
  isPinned: boolean
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId, "messages", messageId), {
    isPinned,
    updatedAt: new Date().toISOString(),
  });
}

export async function createAnnouncement(
  trip: Trip,
  author: UserProfile,
  members: TripMember[],
  input: {
    title: string;
    body: string;
    isImportant: boolean;
    isPinned: boolean;
    notifyAll: boolean;
  }
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const annRef = doc(collection(db, "trips", trip.id, "announcements"));

  const announcement: Announcement = {
    id: annRef.id,
    tripId: trip.id,
    title: input.title.trim(),
    body: input.body.trim(),
    isImportant: input.isImportant,
    isPinned: input.isPinned,
    readBy: [author.uid],
    createdBy: author.uid,
    createdByName: author.displayName,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(annRef, announcement);

  if (input.notifyAll) {
    for (const m of members) {
      if (m.uid === author.uid) continue;
      const notifRef = doc(collection(db, "users", m.uid, "notifications"));
      const notif: AppNotification = {
        id: notifRef.id,
        userId: m.uid,
        tripId: trip.id,
        tripName: trip.name,
        type: "announcement",
        title: `${input.isImportant ? "[Important] " : ""}${input.title.trim()}`,
        body: `${trip.name} • ${input.body.trim().slice(0, 100)}`,
        isRead: false,
        link: `/trips/${trip.id}/updates`,
        createdAt: now,
      };
      batch.set(notifRef, notif);
    }
  }

  await batch.commit();
  return annRef.id;
}

export async function togglePinAnnouncement(
  tripId: string,
  announcementId: string,
  isPinned: boolean
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId, "announcements", announcementId), {
    isPinned,
    updatedAt: new Date().toISOString(),
  });
}

export async function markAnnouncementRead(
  tripId: string,
  announcementId: string,
  uid: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "trips", tripId, "announcements", announcementId), {
    readBy: arrayUnion(uid),
  });
}

export async function deleteAnnouncement(
  tripId: string,
  announcementId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "announcements", announcementId));
}

// ==========================================
// PHASE 4: DOCUMENTS, NOTES & REMINDERS
// ==========================================

export function subscribeToTripDocuments(
  tripId: string,
  callback: (docs: TripDocument[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "documents"),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as TripDocument), id: d.id }))
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
      callback(items);
    },
    (error) => onError?.(error)
  );
}

export async function addTripDocument(
  tripId: string,
  input: {
    title: string;
    category: DocumentCategory;
    url: string;
    fileName: string;
    storageMode: TripDocument["storageMode"];
    notes: string;
  },
  uploader: UserProfile
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const ref = doc(collection(db, "trips", tripId, "documents"));

  const docData: TripDocument = {
    id: ref.id,
    tripId,
    title: input.title.trim(),
    category: input.category,
    url: input.url.trim(),
    fileName: input.fileName.trim() || input.title.trim(),
    storageMode: input.storageMode,
    uploadedBy: uploader.uid,
    uploadedByName: uploader.displayName,
    uploadedAt: now,
    notes: input.notes.trim(),
  };

  await setDoc(ref, docData);
  return ref.id;
}

export async function deleteTripDocument(
  tripId: string,
  documentId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "documents", documentId));
}

export function subscribeToTripNotes(
  tripId: string,
  callback: (notes: TripNote[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "notes"),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as TripNote), id: d.id }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      callback(items);
    },
    (error) => onError?.(error)
  );
}

export async function saveTripNote(
  tripId: string,
  input: {
    id?: string;
    title: string;
    category: NoteCategory;
    content: string;
  },
  author: UserProfile
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();

  if (input.id) {
    await updateDoc(doc(db, "trips", tripId, "notes", input.id), {
      title: input.title.trim(),
      category: input.category,
      content: input.content.trim(),
      updatedBy: author.uid,
      updatedByName: author.displayName,
      updatedAt: now,
    });
    return input.id;
  }

  const ref = doc(collection(db, "trips", tripId, "notes"));
  const note: TripNote = {
    id: ref.id,
    tripId,
    title: input.title.trim(),
    category: input.category,
    content: input.content.trim(),
    updatedBy: author.uid,
    updatedByName: author.displayName,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(ref, note);
  return ref.id;
}

export async function deleteTripNote(tripId: string, noteId: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "notes", noteId));
}

export function subscribeToTripReminders(
  tripId: string,
  callback: (reminders: Reminder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, "trips", tripId, "reminders"),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as Reminder), id: d.id }))
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      callback(items);
    },
    (error) => onError?.(error)
  );
}

export async function createTripReminder(
  trip: Trip,
  members: TripMember[],
  input: {
    title: string;
    description: string;
    date: string;
    time: string;
    targetType: "everyone" | "selected";
    targetMemberIds: string[];
  },
  creator: UserProfile
): Promise<string> {
  const db = requireDb();
  const now = new Date().toISOString();
  const ref = doc(collection(db, "trips", trip.id, "reminders"));

  const recipientIds =
    input.targetType === "everyone"
      ? members.map((m) => m.uid)
      : Array.from(new Set(input.targetMemberIds));

  const reminder: Reminder = {
    id: ref.id,
    tripId: trip.id,
    title: input.title.trim(),
    description: input.description.trim(),
    date: input.date,
    time: input.time,
    targetType: input.targetType,
    targetMemberIds: recipientIds,
    createdBy: creator.uid,
    createdAt: now,
  };

  const batch = writeBatch(db);
  batch.set(ref, reminder);

  for (const uid of recipientIds) {
    const notifRef = doc(collection(db, "users", uid, "notifications"));
    const notif: AppNotification = {
      id: notifRef.id,
      userId: uid,
      tripId: trip.id,
      tripName: trip.name,
      type: "custom",
      title: `Reminder: ${input.title.trim()}`,
      body: `${trip.name} • ${input.date} at ${input.time}${
        input.description.trim() ? ` — ${input.description.trim()}` : ""
      }`,
      isRead: false,
      link: `/trips/${trip.id}/notes`,
      createdAt: now,
    };
    batch.set(notifRef, notif);
  }

  await batch.commit();
  return ref.id;
}

export async function deleteTripReminder(
  tripId: string,
  reminderId: string
): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "trips", tripId, "reminders", reminderId));
}

export async function restoreTripFromBackup(
  backup: {
    trip: {
      name: string;
      destination: string;
      startDate: string;
      endDate: string;
      description?: string;
      coverImage?: string;
      currency: CurrencyCode;
      estimatedBudgetPaise: number;
    };
    expenses: Array<Record<string, unknown>>;
    contributions: Array<Record<string, unknown>>;
    agencyBookings: Array<Record<string, unknown>>;
    documents: Array<Record<string, unknown>>;
    notes: Array<Record<string, unknown>>;
    reminders: Array<Record<string, unknown>>;
  },
  creator: UserProfile
): Promise<{ tripId: string }> {
  const db = requireDb();
  const { tripId } = await createTrip(
    {
      name: `${backup.trip.name} (Restored)`,
      destination: backup.trip.destination,
      startDate: backup.trip.startDate,
      endDate: backup.trip.endDate,
      description: backup.trip.description || "",
      coverImage: backup.trip.coverImage || "",
      currency: backup.trip.currency,
      estimatedBudgetPaise: backup.trip.estimatedBudgetPaise,
    },
    creator
  );

  const now = new Date().toISOString();
  const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

  for (const exp of backup.expenses) {
    const amountPaise = Number(exp.amountPaise);
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) continue;
    const ref = doc(collection(db, "trips", tripId, "expenses"));
    ops.push({
      ref,
      data: {
        ...exp,
        id: ref.id,
        tripId,
        createdBy: creator.uid,
        updatedAt: now,
      },
    });
  }

  for (const c of backup.contributions) {
    const amountPaise = Number(c.amountPaise);
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) continue;
    const ref = doc(collection(db, "trips", tripId, "contributions"));
    ops.push({
      ref,
      data: {
        ...c,
        id: ref.id,
        tripId,
        createdBy: creator.uid,
        updatedAt: now,
      },
    });
  }

  for (const b of backup.agencyBookings) {
    const pkg = Number(b.packageAmountPaise);
    const adv = Number(b.advancePaidPaise);
    if (!Number.isInteger(pkg) || pkg < 0 || !Number.isInteger(adv) || adv < 0) continue;
    const ref = doc(collection(db, "trips", tripId, "agencyBookings"));
    ops.push({
      ref,
      data: {
        ...b,
        id: ref.id,
        tripId,
        createdBy: creator.uid,
        updatedAt: now,
      },
    });
  }

  for (const docItem of backup.documents) {
    if (docItem.storageMode === "local_only") continue;
    const ref = doc(collection(db, "trips", tripId, "documents"));
    ops.push({
      ref,
      data: {
        ...docItem,
        id: ref.id,
        tripId,
        uploadedBy: creator.uid,
        uploadedByName: creator.displayName,
      },
    });
  }

  for (const n of backup.notes) {
    const ref = doc(collection(db, "trips", tripId, "notes"));
    ops.push({
      ref,
      data: {
        ...n,
        id: ref.id,
        tripId,
        updatedBy: creator.uid,
        updatedByName: creator.displayName,
        updatedAt: now,
      },
    });
  }

  for (const r of backup.reminders) {
    const ref = doc(collection(db, "trips", tripId, "reminders"));
    ops.push({
      ref,
      data: {
        ...r,
        id: ref.id,
        tripId,
        createdBy: creator.uid,
      },
    });
  }

  // Commit in chunks of 400 to stay safely below Firestore's 500-op batch limit
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const item of ops.slice(i, i + 400)) {
      batch.set(item.ref, item.data);
    }
    await batch.commit();
  }

  return { tripId };
}

export async function addOrInviteMemberByAdmin(
  trip: Trip,
  admin: UserProfile,
  rawIdentifier: string
): Promise<
  | { status: "added"; displayName: string }
  | { status: "already_member"; displayName: string }
  | { status: "invited"; email: string }
> {
  const db = requireDb();
  const trimmed = rawIdentifier.trim().toLowerCase();
  if (!trimmed) {
    throw new Error("Enter a friend's email address or username.");
  }

  let targetUser: UserProfile | null = null;
  let targetEmail = "";

  if (trimmed.includes("@")) {
    targetEmail = trimmed;
    const snap = await getDocs(
      query(collection(db, "users"), where("email", "==", targetEmail))
    );
    if (!snap.empty) {
      targetUser = snap.docs[0].data() as UserProfile;
    }
  } else {
    const cleanUsername = normalizeUsername(trimmed);
    const unameSnap = await getDoc(doc(db, "usernames", cleanUsername));
    if (!unameSnap.exists()) {
      throw new Error(
        `No registered user found with username "@${cleanUsername}". Ask them to create an account or invite them by email.`
      );
    }
    const uid = unameSnap.data().uid as string;
    const userSnap = await getDoc(doc(db, "users", uid));
    if (!userSnap.exists()) {
      throw new Error("Could not find user profile for that username.");
    }
    targetUser = userSnap.data() as UserProfile;
    targetEmail = targetUser.email.trim().toLowerCase();
  }

  if (targetUser) {
    if (trip.memberIds.includes(targetUser.uid)) {
      return { status: "already_member", displayName: targetUser.displayName };
    }

    const now = new Date().toISOString();
    const batch = writeBatch(db);
    const newMember: TripMember = {
      uid: targetUser.uid,
      tripId: trip.id,
      displayName: targetUser.displayName,
      email: targetUser.email,
      photoURL: targetUser.photoURL || "",
      role: "member",
      joinedAt: now,
      updatedAt: now,
    };

    batch.set(doc(db, "trips", trip.id, "members", targetUser.uid), newMember);
    batch.update(doc(db, "trips", trip.id), {
      memberIds: arrayUnion(targetUser.uid),
      memberCount: increment(1),
      updatedAt: now,
    });

    const notifRef = doc(collection(db, "users", targetUser.uid, "notifications"));
    const notif: AppNotification = {
      id: notifRef.id,
      userId: targetUser.uid,
      tripId: trip.id,
      tripName: trip.name,
      type: "member",
      title: `Added to ${trip.name}`,
      body: `${admin.displayName} added you to ${trip.name} (${trip.destination}).`,
      isRead: false,
      link: `/trips/${trip.id}`,
      createdAt: now,
    };
    batch.set(notifRef, notif);
    await batch.commit();

    return { status: "added", displayName: targetUser.displayName };
  }

  // Friend hasn't signed up yet -> store pre-approved email invite
  const safeId = `${trip.id}_${targetEmail.replace(/[^a-z0-9]/g, "_")}`;
  const now = new Date().toISOString();
  const inviteDoc: EmailTripInvite = {
    id: safeId,
    email: targetEmail,
    tripId: trip.id,
    tripName: trip.name,
    destination: trip.destination,
    inviteCode: trip.inviteCode,
    invitedBy: admin.uid,
    invitedByName: admin.displayName,
    status: "pending",
    createdAt: now,
  };
  await setDoc(doc(db, "emailInvites", safeId), inviteDoc);
  return { status: "invited", email: targetEmail };
}

export function subscribeToTripPendingEmailInvites(
  tripId: string,
  adminUid: string,
  callback: (invites: EmailTripInvite[]) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    callback([]);
    return () => {};
  }

  const q = query(
    collection(db, "emailInvites"),
    where("invitedBy", "==", adminUid)
  );
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => ({ ...(d.data() as EmailTripInvite), id: d.id }))
      .filter((inv) => inv.tripId === tripId && inv.status === "pending")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    callback(items);
  });
}

export function subscribeToMyPendingEmailInvites(
  email: string | undefined,
  callback: (invites: EmailTripInvite[]) => void
): () => void {
  const db = getFirebaseDb();
  const cleanEmail = email?.trim().toLowerCase();
  if (!db || !cleanEmail) {
    callback([]);
    return () => {};
  }

  const q = query(
    collection(db, "emailInvites"),
    where("email", "==", cleanEmail)
  );
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => ({ ...(d.data() as EmailTripInvite), id: d.id }))
      .filter((inv) => inv.status === "pending")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    callback(items);
  });
}

export async function acceptEmailInvite(
  invite: EmailTripInvite,
  user: UserProfile
): Promise<{ tripId: string }> {
  const db = requireDb();
  const result = await joinTripWithInvite(invite.inviteCode, user);
  await updateDoc(doc(db, "emailInvites", invite.id), {
    status: "accepted",
  });
  return { tripId: result.tripId };
}

export async function deleteEmailInvite(inviteId: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "emailInvites", inviteId));
}
