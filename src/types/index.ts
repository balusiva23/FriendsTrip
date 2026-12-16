export type TripRole = "primary_admin" | "co_admin" | "member";

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "THB" | "AED" | "SGD";

export type ExpenseCategory =
  | "flight_tickets"
  | "train_tickets"
  | "bus_tickets"
  | "cab_transport"
  | "hotel"
  | "food"
  | "activities"
  | "agency_package"
  | "shopping"
  | "miscellaneous";

export type PaymentMode = "upi" | "cash" | "card" | "bank_transfer" | "other";

export type SplitType = "equal" | "selected" | "custom";

export interface UserProfile {
  uid: string;
  displayName: string;
  username?: string;
  email: string;
  photoURL: string;
  phone?: string;
  upiId?: string;
  preferredCurrency?: CurrencyCode;
  createdAt: string;
  updatedAt: string;
}

export interface EmailTripInvite {
  id: string;
  email: string;
  tripId: string;
  tripName: string;
  destination: string;
  inviteCode: string;
  invitedBy: string;
  invitedByName: string;
  status: "pending" | "accepted";
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  description: string;
  coverImage: string;
  currency: CurrencyCode;
  estimatedBudgetPaise: number; // Integer minor units (paise for INR)
  inviteCode: string;
  inviteActive: boolean;
  primaryAdminId: string;
  createdBy: string;
  memberIds: string[];
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TripInvite {
  code: string;
  tripId: string;
  tripName: string;
  destination: string;
  startDate: string;
  endDate: string;
  createdBy: string;
  isActive: boolean;
  createdAt: string;
}

export interface TripMember {
  uid: string;
  tripId: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: TripRole;
  inviteCode?: string;
  joinedAt: string;
  updatedAt: string;
}

export interface ExpenseSplit {
  uid: string;
  amountPaise: number;
}

export interface ExpenseEditHistoryEntry {
  editedBy: string;
  editedByName: string;
  editedAt: string;
  summary: string;
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  amountPaise: number;
  category: ExpenseCategory;
  paidBy: string;
  paidByName: string;
  date: string; // YYYY-MM-DD
  paymentMode: PaymentMode;
  splitType: SplitType;
  includedMemberIds: string[];
  splits: ExpenseSplit[];
  notes: string;
  receiptUrl?: string;
  isSettlement?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  editHistory: ExpenseEditHistoryEntry[];
}

export interface Contribution {
  id: string;
  tripId: string;
  memberId: string;
  memberName: string;
  amountPaise: number;
  paymentDate: string;
  paymentMode: PaymentMode;
  proofUrl?: string;
  status: "pending" | "verified";
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgencyPaymentInstallment {
  id: string;
  amountPaise: number;
  paidDate: string;
  paymentMode: PaymentMode;
  paidBy: string;
  paidByName: string;
  notes: string;
}

export interface AgencyBooking {
  id: string;
  tripId: string;
  agencyName: string;
  packageAmountPaise: number;
  advancePaidPaise: number;
  deadline: string;
  status: "pending" | "partial" | "paid";
  installments: AgencyPaymentInstallment[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  tripId: string;
  senderId: string;
  senderName: string;
  senderPhotoURL: string;
  text: string;
  attachmentName?: string;
  attachmentUrl?: string;
  attachmentType?: "image" | "document" | "audio";
  replyToId?: string;
  replyToText?: string;
  replyToSenderName?: string;
  isPinned: boolean;
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  tripId: string;
  title: string;
  body: string;
  isImportant: boolean;
  isPinned: boolean;
  readBy: string[];
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  tripId: string;
  title: string;
  description: string;
  date: string;
  time: string;
  targetType: "everyone" | "selected";
  targetMemberIds: string[];
  createdBy: string;
  createdAt: string;
}

export type DocumentCategory =
  | "flight_ticket"
  | "train_ticket"
  | "bus_ticket"
  | "hotel_confirmation"
  | "agency_document"
  | "receipt"
  | "other";

export interface TripDocument {
  id: string;
  tripId: string;
  title: string;
  category: DocumentCategory;
  url: string;
  fileName: string;
  storageMode: "external_link" | "firebase_storage" | "local_only";
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
  notes: string;
}

export type NoteCategory =
  | "packing_list"
  | "travel_instructions"
  | "addresses"
  | "emergency_contacts"
  | "general";

export interface TripNote {
  id: string;
  tripId: string;
  title: string;
  category: NoteCategory;
  content: string;
  updatedBy: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  tripId?: string;
  tripName?: string;
  type: "message" | "announcement" | "payment_reminder" | "departure_reminder" | "custom" | "member";
  title: string;
  body: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}
