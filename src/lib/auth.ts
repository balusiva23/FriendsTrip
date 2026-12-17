import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb, googleProvider } from "@/lib/firebase";
import type { CurrencyCode, UserProfile } from "@/types";

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
}

export function buildFallbackUserProfile(user: User, username?: string): UserProfile {
  const now = new Date().toISOString();
  const cleanEmail = (user.email || "").trim().toLowerCase();
  return {
    uid: user.uid,
    displayName: user.displayName || cleanEmail.split("@")[0] || "Friend",
    ...(username ? { username: normalizeUsername(username) } : {}),
    email: cleanEmail,
    photoURL: user.photoURL || "",
    preferredCurrency: "INR",
    createdAt: now,
    updatedAt: now,
  };
}

export async function ensureUserProfile(
  user: User,
  preferredUsername?: string
): Promise<UserProfile> {
  const db = getFirebaseDb();
  const now = new Date().toISOString();
  const fallbackProfile = buildFallbackUserProfile(user, preferredUsername);

  if (!db) return fallbackProfile;

  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const existing = snap.data() as UserProfile;
    const updated: UserProfile = {
      ...existing,
      uid: user.uid,
      displayName: user.displayName || existing.displayName || "Friend",
      email: (user.email || existing.email || "").trim().toLowerCase(),
      photoURL: user.photoURL || existing.photoURL || "",
      ...(preferredUsername && !existing.username
        ? { username: normalizeUsername(preferredUsername) }
        : {}),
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

export async function claimUsername(
  uid: string,
  email: string,
  rawUsername: string
): Promise<string> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured yet.");
  const username = normalizeUsername(rawUsername);
  if (username.length < 3) {
    throw new Error("Username must be at least 3 characters (letters, numbers, _).");
  }

  const usernameRef = doc(db, "usernames", username);
  const existing = await getDoc(usernameRef);
  if (existing.exists() && existing.data().uid !== uid) {
    throw new Error(`Username "@${username}" is already taken.`);
  }

  await setDoc(usernameRef, {
    uid,
    email: email.trim().toLowerCase(),
    username,
    updatedAt: new Date().toISOString(),
  });
  return username;
}

export async function resolveEmailFromIdentifier(identifier: string): Promise<string> {
  const trimmed = identifier.trim().toLowerCase();
  if (!trimmed) {
    throw new Error("Please enter your email or username.");
  }
  if (trimmed.includes("@")) {
    return trimmed;
  }

  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firebase is not configured yet.");
  }
  const username = normalizeUsername(trimmed);
  const snap = await getDoc(doc(db, "usernames", username));
  if (!snap.exists()) {
    throw new Error(`No account found with username "${trimmed}".`);
  }
  const email = snap.data().email as string | undefined;
  if (!email) {
    throw new Error("Username record is missing an email address.");
  }
  return email.trim().toLowerCase();
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    username?: string;
    email?: string;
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

  if (updates.displayName !== undefined) {
    cleanUpdates.displayName = updates.displayName.trim();
  }
  if (updates.username !== undefined && updates.username.trim()) {
    if (!updates.email) {
      throw new Error("Email is required to update username.");
    }
    cleanUpdates.username = await claimUsername(
      uid,
      updates.email,
      updates.username
    );
  }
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

export async function signInWithEmailOrUsername(
  identifier: string,
  password: string
): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase is not configured yet.");
  }
  const email = await resolveEmailFromIdentifier(identifier);
  const result = await signInWithEmailAndPassword(auth, email, password);
  return ensureUserProfile(result.user);
}

export async function signUpWithEmailAndUsername(input: {
  displayName: string;
  username?: string;
  email: string;
  password: string;
}): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  if (!auth || !db) {
    throw new Error("Firebase is not configured yet.");
  }

  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.displayName.trim();
  const cleanUsername = input.username ? normalizeUsername(input.username) : "";

  if (cleanUsername) {
    if (cleanUsername.length < 3) {
      throw new Error("Username must be at least 3 characters (letters, numbers, _).");
    }
    const existingUsername = await getDoc(doc(db, "usernames", cleanUsername));
    if (existingUsername.exists()) {
      throw new Error(`Username "@${cleanUsername}" is already taken.`);
    }
  }

  const result = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
  if (cleanName) {
    await updateProfile(result.user, { displayName: cleanName });
  }

  if (cleanUsername) {
    await setDoc(doc(db, "usernames", cleanUsername), {
      uid: result.user.uid,
      email: cleanEmail,
      username: cleanUsername,
      updatedAt: new Date().toISOString(),
    });
  }

  return ensureUserProfile(result.user, cleanUsername || undefined);
}

export async function sendResetPassword(identifier: string): Promise<string> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase is not configured yet.");
  }
  const email = await resolveEmailFromIdentifier(identifier);
  await sendPasswordResetEmail(auth, email);
  return email;
}

export function hasPasswordProvider(user: User | null): boolean {
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === "password");
}

export async function setPasswordForAccount(newPassword: string): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!auth || !user || !user.email) {
    throw new Error("You must be signed in with a valid email account.");
  }
  if (newPassword.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const cred = EmailAuthProvider.credential(user.email, newPassword);
  try {
    await linkWithCredential(user, cred);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "auth/requires-recent-login") {
      await reauthenticateWithPopup(user, googleProvider);
      await linkWithCredential(user, cred);
      return;
    }
    throw err;
  }
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!auth || !user || !user.email) {
    throw new Error("You must be signed in with a valid email account.");
  }
  if (newPassword.length < 6) {
    throw new Error("New password must be at least 6 characters.");
  }

  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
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
