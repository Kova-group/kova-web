export type VerificationStatus =
  | "verified"
  | "pending"
  | "unverified"
  | "rejected"
  | "suspended";

/** Backend verification tier (active VERIFICATION plan). BASIC = free/unverified base tier. */
export type VerificationTier = "BASIC" | "STANDARD" | "GOLD";

export type ProductStatus = "approved" | "pending_review" | "draft" | "unpublished";
export type ProductAvailability = "available" | "reserved" | "sold" | "unavailable";
export type PropertyListingType = "rent" | "sale";
export type VideoOrientation = "portrait" | "landscape";

export interface Vendor {
  id: string;
  username: string;
  fullName: string;
  role: string;
  profileType?: "vendor" | "agent";
  categoryBadge?: string;
  avatarUrl: string | null;
  coverImage?: string | null;
  location: string;
  bio: string;
  verificationStatus: VerificationStatus;
  verificationTier?: VerificationTier | null;
  eligible: boolean;
  rating: number;
  ratingCount: number;
  stats: {
    posts: number;
    followers: number;
    deals: number;
    views: number;
  };
  memberSince: string;
}

export interface Product {
  id: string;
  slug?: string;
  vendorId: string;
  name: string;
  description: string;
  price: number;
  /** Buyer-facing listing price in backend kobo, when sourced from public DTOs. */
  priceKobo?: number;
  pricePeriod?: string;
  deliveryFee: number;
  waybillLabel?: string;
  inspectionLabel?: string;
  inspectionFee?: number;
  inspectionFeeDisplayKobo?: number;
  cautionFee?: number;
  agentFee?: number;
  agentFeeDisplayKobo?: number;
  amenities?: string[];
  options?: string[];
  condition: "New" | "Fairly Used" | "Like New" | "Used - Good" | "Refurbished";
  category: string;
  bedrooms?: number;
  listingType?: PropertyListingType;
  location: string;
  images: string[];
  isVideo?: boolean;
  videoUrl?: string;
  videoOrientation?: VideoOrientation;
  quantity: number;
  status: ProductStatus;
  availability: ProductAvailability;
  createdAt: string;
  updatedAt: string;
}

export interface Reservation {
  id: string;
  productId: string;
  quantity: number;
  orderId: string;
  expiresAt: string;
  released: boolean;
}

export interface CustomerInfo {
  name: string;
  phone: string;
  email: string;
  currentLocation: string;
  deliveryAddress: string;
  deliveryNotes?: string;
}

export interface UserAccount {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  firstAndMiddleName?: string;
  surname?: string;
  usernameOrBusiness?: string;
  phone: string;
  email: string;
  role: "Buyer";
  passwordHash?: string;
  emailVerified?: boolean;
  verificationToken?: string | null;
  verificationExpiresAt?: string | null;
  confirmationEmailSentAt?: string;
  createdAt: string;
}

export type PaymentCategory =
  | "product"
  | "property_inspection"
  | "property_agent";

export interface Order {
  id: string;
  orderReference: string;
  transactionReference: string;
  userId: string;
  paymentCategory: PaymentCategory;
  paymentLabel: string;
  productId: string;
  productName: string;
  productImage: string;
  selectedOption?: string;
  vendorId: string;
  vendorName: string;
  vendorUsername: string;
  quantity: number;
  unitPrice: number;
  deliveryFee: number;
  subtotal: number;
  commissionRate: number;
  kovaCommission: number;
  vendorBalance: number;
  totalPaid: number;
  customer: CustomerInfo;
  paymentStatus: "pending" | "paid" | "failed";
  paymentMethod: string;
  source: "public_website";
  receiptId: string | null;
  receiptToken: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface Receipt {
  id: string;
  accessToken: string;
  userId: string;
  orderId: string;
  receiptNumber: string;
  orderReference: string;
  transactionReference: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  currentLocation: string;
  deliveryAddress: string;
  deliveryNotes?: string;
  vendorName: string;
  vendorUsername: string;
  vendorLocation?: string;
  vendorCategory?: string;
  productId: string;
  productName: string;
  productDescription: string;
  productImage: string;
  paymentLabel?: string;
  selectedOption?: string;
  quantity: number;
  unitPrice: number;
  deliveryFee: number;
  applicableFees: number;
  totalPaid: number;
  paymentMethod: string;
  paymentStatus: "Paid";
  paidAt: string;
  emailSent?: boolean;
  emailSentAt?: string | null;
  emailDeliveryProvider?: string | null;
}

export interface VendorNotification {
  id: string;
  vendorId: string;
  type: "payment_received";
  title: string;
  message: string;
  orderId: string;
  orderReference: string;
  customerName: string;
  productName: string;
  amountPaid: number;
  paymentStatus: "Paid";
  createdAt: string;
  read: boolean;
}

export interface ChatConversation {
  id: string;
  vendorId: string;
  productId: string | null;
  productName: string | null;
  productPrice: number | null;
  productImage: string | null;
  guestSessionId: string;
  customerName: string;
  customerPhone: string;
  kovaUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderType: "customer" | "vendor";
  senderName: string;
  text: string;
  createdAt: string;
}

export interface VendorRating {
  id: string;
  vendorId: string;
  stars: number;
  reviewerName: string;
  comment: string;
  createdAt: string;
}

export interface KovaDatabase {
  vendors: Vendor[];
  products: Product[];
  users: UserAccount[];
  ratings: VendorRating[];
  reservations: Reservation[];
  orders: Order[];
  receipts: Receipt[];
  notifications: VendorNotification[];
  conversations: ChatConversation[];
  messages: ChatMessage[];
}
