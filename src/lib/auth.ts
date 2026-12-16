import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb, googleProvider } from "@/lib/firebase";
import type { CurrencyCode, UserProfile } from "@/types";

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const db = getFirebaseDb();
  const now = new Date().toISOString();

  const fallbackProfile: UserProfile = {
    uid: user.uid,
    displayName: user.displayName || user.email?.split("@")[0] || "Friend",
    email: user.email || "",
    photoURL: user.photoURL || "",
    preferredCurrency: "INR",
    createdAt: now,
    updatedAt: now,
  };

  if (!db) return fallbackProfile;

  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const existing = snap.data() as UserProfile;
    const updated: UserProfile = {
      ...existing,
      uid: user.uid,
      displayName: user.displayName || existing.displayName || "Friend",
      email: user.email || existing.email || "",
      photoURL: user.photoURL || existing.photoURL || "",
      updatedAt: now,
    };
    await setDoc(userRef, updated, { merge: true });
    return updated;
  }

  await setDoc(userRef, fallbackProfile);
  return fallbackProfile;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    phone?: string;
    upiId?: string;
    preferredCurrency?: CurrencyCode;
  }
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured yet.");
  const cleanUpdates: Record<string, unknown> = {
    uid,
    updatedAt: new Date().toISOString(),
  };
  if (updates.displayName !== undefined) cleanUpdates.displayName = updates.displayName.trim();
  if (updates.phone !== undefined) cleanUpdates.phone = updates.phone.trim();
  if (updates.upiId !== undefined) cleanUpdates.upiId = updates.upiId.trim();
  if (updates.preferredCurrency !== undefined) {
    cleanUpdates.preferredCurrency = updates.preferredCurrency;
  }

  await setDoc(doc(db, "users", uid), cleanUpdates, { merge: true });
}

export async function signInWithGoogle(): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error(
      "Firebase is not configured. Please fill in .env.local using your Firebase project settings."
    );
  }
  const result = await signInWithPopup(auth, googleProvider);
  return ensureUserProfile(result.user);
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function subscribeToAuthChanges(
  callback: (user: User | null) => void
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}
