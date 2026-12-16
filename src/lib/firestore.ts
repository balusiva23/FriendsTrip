import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { generateInviteCode, normalizeInviteCode } from "@/utils/invite";
import type {
  Announcement,
  AppNotification,
  CurrencyCode,
  Expense,
  Trip,
  TripInvite,
  TripMember,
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
  const tripSnap = await getDoc(tripRef);
  const currentCount = tripSnap.exists()
    ? ((tripSnap.data() as Trip).memberIds?.length ?? 1)
    : 1;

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
    memberCount: currentCount + 1,
    updatedAt: now,
  });

  if (invite.createdBy && invite.createdBy !== user.uid) {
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
    batch.set(notifRef, notification);
  }

  await batch.commit();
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
