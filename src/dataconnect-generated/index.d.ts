import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise, DataConnectSettings } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;
export const dataConnectSettings: DataConnectSettings;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;




export interface AnnouncementDismissal_Key {
  id: UUIDString;
  __typename?: 'AnnouncementDismissal_Key';
}

export interface BillingInvoice_Key {
  id: UUIDString;
  __typename?: 'BillingInvoice_Key';
}

export interface BranchGstMapping_Key {
  id: UUIDString;
  __typename?: 'BranchGstMapping_Key';
}

export interface Branch_Key {
  id: UUIDString;
  __typename?: 'Branch_Key';
}

export interface BusinessMembership_Key {
  id: UUIDString;
  __typename?: 'BusinessMembership_Key';
}

export interface BusinessSubscription_Key {
  id: UUIDString;
  __typename?: 'BusinessSubscription_Key';
}

export interface Business_Key {
  id: UUIDString;
  __typename?: 'Business_Key';
}

export interface CreateBranchData {
  branch_insert: Branch_Key;
}

export interface CreateBranchVariables {
  businessId: UUIDString;
  name: string;
  code: string;
  phone?: string | null;
  email?: string | null;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  timezone: string;
  operatingHours?: string | null;
  isActive?: boolean | null;
}

export interface CreateBusinessData {
  business_insert: Business_Key;
}

export interface CreateBusinessMembershipData {
  businessMembership_insert: BusinessMembership_Key;
}

export interface CreateBusinessMembershipVariables {
  businessId: UUIDString;
  userId: UUIDString;
  branchId?: UUIDString | null;
}

export interface CreateBusinessVariables {
  name: string;
  slug: string;
  email: string;
  currency?: string | null;
}

export interface CreateCustomerData {
  customer_insert: Customer_Key;
}

export interface CreateCustomerVariables {
  businessId: UUIDString;
  branchId?: UUIDString | null;
  fullName: string;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  segment: string;
  loyaltyTier: string;
  loyaltyPoints: number;
  notes?: string | null;
  isActive: boolean;
}

export interface CreateGstRegistrationData {
  gstRegistration_insert: GstRegistration_Key;
}

export interface CreateGstRegistrationVariables {
  businessId: UUIDString;
  gstin: string;
  legalName: string;
  registrationType: string;
  state: string;
  addressLine1: string;
  city?: string | null;
  postalCode?: string | null;
  isDefault: boolean;
  isActive: boolean;
  updatedAt: TimestampString;
}

export interface CreateProductCategoryData {
  productCategory_insert: ProductCategory_Key;
}

export interface CreateProductCategoryVariables {
  businessId: UUIDString;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface CreateProductData {
  product_insert: Product_Key;
}

export interface CreateProductVariables {
  businessId: UUIDString;
  branchId?: UUIDString | null;
  categoryId?: UUIDString | null;
  name: string;
  sku: string;
  barcode?: string | null;
  description?: string | null;
  brand?: string | null;
  unit: string;
  productType: string;
  costPrice: number;
  sellingPrice: number;
  taxRate?: number | null;
  taxInclusive: boolean;
  hsnCode?: string | null;
  taxClassification: string;
  imageUrl?: string | null;
  variantsJson?: string | null;
  isActive: boolean;
}

export interface CreateRoleData {
  role_insert: Role_Key;
}

export interface CreateRoleVariables {
  businessId?: UUIDString | null;
  code: string;
  name: string;
  isSystem?: boolean | null;
}

export interface CreateSupplierData {
  supplier_insert: Supplier_Key;
}

export interface CreateSupplierVariables {
  businessId: UUIDString;
  branchId?: UUIDString | null;
  companyName: string;
  contactPerson?: string | null;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  taxIdentifier?: string | null;
  notes?: string | null;
  isActive: boolean;
}

export interface CreateUserProfileData {
  userProfile_insert: UserProfile_Key;
}

export interface CreateUserProfileVariables {
  authUid: string;
  email?: string | null;
  phone?: string | null;
  fullName: string;
}

export interface CreateUserRoleData {
  userRole_insert: UserRole_Key;
}

export interface CreateUserRoleVariables {
  businessId: UUIDString;
  membershipId: UUIDString;
  userId: UUIDString;
  roleId: UUIDString;
  branchId?: UUIDString | null;
}

export interface Customer_Key {
  id: UUIDString;
  __typename?: 'Customer_Key';
}

export interface DeleteGstRegistrationData {
  gstRegistration_delete?: GstRegistration_Key | null;
}

export interface DeleteGstRegistrationVariables {
  id: UUIDString;
}

export interface DismissPlatformAnnouncementData {
  announcementDismissal_insert: AnnouncementDismissal_Key;
}

export interface DismissPlatformAnnouncementVariables {
  announcementId: UUIDString;
  userId: UUIDString;
  businessId: UUIDString;
}

export interface ExpenseCategory_Key {
  id: UUIDString;
  __typename?: 'ExpenseCategory_Key';
}

export interface ExpenseHistory_Key {
  id: UUIDString;
  __typename?: 'ExpenseHistory_Key';
}

export interface Expense_Key {
  id: UUIDString;
  __typename?: 'Expense_Key';
}

export interface GetBranchByCodeData {
  branches: ({
    id: UUIDString;
    businessId: UUIDString;
    code: string;
  } & Branch_Key)[];
}

export interface GetBranchByCodeVariables {
  businessId: UUIDString;
  code: string;
}

export interface GetBranchByIdData {
  branch?: {
    id: UUIDString;
    businessId: UUIDString;
    code: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    timezone: string;
    operatingHours?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Branch_Key;
}

export interface GetBranchByIdVariables {
  id: UUIDString;
}

export interface GetBusinessBySlugData {
  businesses: ({
    id: UUIDString;
    name: string;
    slug: string;
    isActive: boolean;
    createdAt: TimestampString;
  } & Business_Key)[];
}

export interface GetBusinessBySlugVariables {
  slug: string;
}

export interface GetBusinessDetailsData {
  business?: {
    id: UUIDString;
    name: string;
    slug: string;
    businessType?: string | null;
    description?: string | null;
    logoUrl?: string | null;
    email: string;
    phone?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    timezone?: string | null;
    currency: string;
    taxIdentifier?: string | null;
    taxRate?: number | null;
    operatingHours?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Business_Key;
}

export interface GetBusinessDetailsVariables {
  id: UUIDString;
}

export interface GetCustomerByIdData {
  customer?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    fullName: string;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    segment: string;
    loyaltyTier: string;
    loyaltyPoints: number;
    totalOrders: number;
    totalSpent: number;
    lastPurchaseAt?: TimestampString | null;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Customer_Key;
}

export interface GetCustomerByIdVariables {
  id: UUIDString;
}

export interface GetProductByIdData {
  product?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    categoryId?: UUIDString | null;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string | null;
    brand?: string | null;
    unit: string;
    productType: string;
    costPrice: number;
    sellingPrice: number;
    taxRate?: number | null;
    taxInclusive: boolean;
    hsnCode?: string | null;
    taxClassification: string;
    imageUrl?: string | null;
    variantsJson?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Product_Key;
}

export interface GetProductByIdVariables {
  id: UUIDString;
}

export interface GetSubscriptionByBusinessData {
  businessSubscriptions: ({
    id: UUIDString;
    businessId: UUIDString;
    planCode: string;
    billingCycle: string;
    status: string;
    maxBranches: number;
    maxUsers: number;
  } & BusinessSubscription_Key)[];
}

export interface GetSubscriptionByBusinessVariables {
  businessId: UUIDString;
}

export interface GetSupplierByIdData {
  supplier?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    companyName: string;
    contactPerson?: string | null;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    taxIdentifier?: string | null;
    outstandingAmount: number;
    totalPurchases: number;
    totalPurchasedAmount: number;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Supplier_Key;
}

export interface GetSupplierByIdVariables {
  id: UUIDString;
}

export interface GetUserProfileByAuthUidData {
  userProfiles: ({
    id: UUIDString;
    authUid: string;
    email?: string | null;
    phone?: string | null;
    fullName: string;
    isPlatformAdmin: boolean;
    isActive: boolean;
    lastLoginAt?: TimestampString | null;
  } & UserProfile_Key)[];
}

export interface GetUserProfileByAuthUidVariables {
  authUid: string;
}

export interface GetUserProfileByPhoneData {
  userProfiles: ({
    id: UUIDString;
    authUid: string;
    email?: string | null;
    phone?: string | null;
    fullName: string;
    isPlatformAdmin: boolean;
    isActive: boolean;
  } & UserProfile_Key)[];
}

export interface GetUserProfileByPhoneVariables {
  phone: string;
}

export interface GstComplianceRecord_Key {
  id: UUIDString;
  __typename?: 'GstComplianceRecord_Key';
}

export interface GstItcEntry_Key {
  id: UUIDString;
  __typename?: 'GstItcEntry_Key';
}

export interface GstNote_Key {
  id: UUIDString;
  __typename?: 'GstNote_Key';
}

export interface GstRateMaster_Key {
  id: UUIDString;
  __typename?: 'GstRateMaster_Key';
}

export interface GstRegistration_Key {
  id: UUIDString;
  __typename?: 'GstRegistration_Key';
}

export interface HsnSacMaster_Key {
  id: UUIDString;
  __typename?: 'HsnSacMaster_Key';
}

export interface InventoryItem_Key {
  id: UUIDString;
  __typename?: 'InventoryItem_Key';
}

export interface InventoryReservation_Key {
  id: UUIDString;
  __typename?: 'InventoryReservation_Key';
}

export interface ListAnnouncementDismissalsForUserData {
  announcementDismissals: ({
    id: UUIDString;
    announcementId: UUIDString;
    userId: UUIDString;
    businessId: UUIDString;
    dismissedAt: TimestampString;
  } & AnnouncementDismissal_Key)[];
}

export interface ListAnnouncementDismissalsForUserVariables {
  businessId: UUIDString;
  userId: UUIDString;
}

export interface ListBranchesByBusinessData {
  branches: ({
    id: UUIDString;
    businessId: UUIDString;
    code: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    timezone: string;
    operatingHours?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Branch_Key)[];
}

export interface ListBranchesByBusinessVariables {
  businessId: UUIDString;
}

export interface ListCustomersByBusinessData {
  customers: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    fullName: string;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    segment: string;
    loyaltyTier: string;
    loyaltyPoints: number;
    totalOrders: number;
    totalSpent: number;
    lastPurchaseAt?: TimestampString | null;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Customer_Key)[];
}

export interface ListCustomersByBusinessVariables {
  businessId: UUIDString;
}

export interface ListGstRegistrationsByBusinessData {
  gstRegistrations: ({
    id: UUIDString;
    businessId: UUIDString;
    gstin: string;
    legalName: string;
    registrationType: string;
    state: string;
    addressLine1: string;
    city?: string | null;
    postalCode?: string | null;
    isDefault: boolean;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & GstRegistration_Key)[];
}

export interface ListGstRegistrationsByBusinessVariables {
  businessId: UUIDString;
}

export interface ListMembershipsByBusinessData {
  businessMemberships: ({
    id: UUIDString;
    businessId: UUIDString;
    userId: UUIDString;
    branchId?: UUIDString | null;
    status: string;
    isActive: boolean;
    user: {
      id: UUIDString;
      fullName: string;
      email?: string | null;
    } & UserProfile_Key;
  } & BusinessMembership_Key)[];
}

export interface ListMembershipsByBusinessVariables {
  businessId: UUIDString;
}

export interface ListMembershipsByUserData {
  businessMemberships: ({
    id: UUIDString;
    businessId: UUIDString;
    userId: UUIDString;
    branchId?: UUIDString | null;
    status: string;
    isActive: boolean;
    business: {
      id: UUIDString;
      name: string;
      slug: string;
      isActive: boolean;
    } & Business_Key;
    branch?: {
      id: UUIDString;
      code: string;
      name: string;
      isActive: boolean;
    } & Branch_Key;
  } & BusinessMembership_Key)[];
}

export interface ListMembershipsByUserVariables {
  userId: UUIDString;
}

export interface ListPlatformAnnouncementsData {
  platformAnnouncements: ({
    id: UUIDString;
    title: string;
    message: string;
    announcementType: string;
    targetAudience: string;
    targetBusinessIdsJson?: string | null;
    targetPlanCode?: string | null;
    isDismissible: boolean;
    status: string;
    startsAt?: TimestampString | null;
    endsAt?: TimestampString | null;
    createdByUserId: UUIDString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & PlatformAnnouncement_Key)[];
}

export interface ListProductCategoriesByBusinessData {
  productCategories: ({
    id: UUIDString;
    businessId: UUIDString;
    name: string;
    description?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & ProductCategory_Key)[];
}

export interface ListProductCategoriesByBusinessVariables {
  businessId: UUIDString;
}

export interface ListProductsByBusinessData {
  products: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    categoryId?: UUIDString | null;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string | null;
    brand?: string | null;
    unit: string;
    productType: string;
    costPrice: number;
    sellingPrice: number;
    taxRate?: number | null;
    taxInclusive: boolean;
    hsnCode?: string | null;
    taxClassification: string;
    imageUrl?: string | null;
    variantsJson?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Product_Key)[];
}

export interface ListProductsByBusinessVariables {
  businessId: UUIDString;
}

export interface ListSuppliersByBusinessData {
  suppliers: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    companyName: string;
    contactPerson?: string | null;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    taxIdentifier?: string | null;
    outstandingAmount: number;
    totalPurchases: number;
    totalPurchasedAmount: number;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Supplier_Key)[];
}

export interface ListSuppliersByBusinessVariables {
  businessId: UUIDString;
}

export interface ListSupportTicketMessagesData {
  supportTicketMessages: ({
    id: UUIDString;
    ticketId: UUIDString;
    businessId: UUIDString;
    senderUserId: UUIDString;
    senderRole: string;
    message: string;
    isInternalNote: boolean;
    attachmentUrl?: string | null;
    createdAt: TimestampString;
  } & SupportTicketMessage_Key)[];
}

export interface ListSupportTicketMessagesVariables {
  ticketId: UUIDString;
}

export interface ListSupportTicketsByBusinessData {
  supportTickets: ({
    id: UUIDString;
    ticketNumber: string;
    businessId: UUIDString;
    createdByUserId: UUIDString;
    subject: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    attachmentUrl?: string | null;
    lastMessageAt: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & SupportTicket_Key)[];
}

export interface ListSupportTicketsByBusinessVariables {
  businessId: UUIDString;
}

export interface ListSupportTicketsData {
  supportTickets: ({
    id: UUIDString;
    ticketNumber: string;
    businessId: UUIDString;
    createdByUserId: UUIDString;
    subject: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    attachmentUrl?: string | null;
    lastMessageAt: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & SupportTicket_Key)[];
}

export interface ListUserRolesByMembershipData {
  userRoles: ({
    id: UUIDString;
    businessId: UUIDString;
    membershipId: UUIDString;
    userId: UUIDString;
    roleId: UUIDString;
    branchId?: UUIDString | null;
    role: {
      id: UUIDString;
      code: string;
      name: string;
    } & Role_Key;
    branch?: {
      id: UUIDString;
      code: string;
      name: string;
      isActive: boolean;
    } & Branch_Key;
  } & UserRole_Key)[];
}

export interface ListUserRolesByMembershipVariables {
  membershipId: UUIDString;
}

export interface LoyaltyConfig_Key {
  id: UUIDString;
  __typename?: 'LoyaltyConfig_Key';
}

export interface LoyaltyTransaction_Key {
  id: UUIDString;
  __typename?: 'LoyaltyTransaction_Key';
}

export interface NotificationPreference_Key {
  id: UUIDString;
  __typename?: 'NotificationPreference_Key';
}

export interface Notification_Key {
  id: UUIDString;
  __typename?: 'Notification_Key';
}

export interface OnlineShop_Key {
  id: UUIDString;
  __typename?: 'OnlineShop_Key';
}

export interface PlatformAnnouncement_Key {
  id: UUIDString;
  __typename?: 'PlatformAnnouncement_Key';
}

export interface PlatformAuditLog_Key {
  id: UUIDString;
  __typename?: 'PlatformAuditLog_Key';
}

export interface ProductCategory_Key {
  id: UUIDString;
  __typename?: 'ProductCategory_Key';
}

export interface Product_Key {
  id: UUIDString;
  __typename?: 'Product_Key';
}

export interface PromotionalOffer_Key {
  id: UUIDString;
  __typename?: 'PromotionalOffer_Key';
}

export interface PurchaseItem_Key {
  id: UUIDString;
  __typename?: 'PurchaseItem_Key';
}

export interface PurchaseOrder_Key {
  id: UUIDString;
  __typename?: 'PurchaseOrder_Key';
}

export interface PurchaseReceipt_Key {
  id: UUIDString;
  __typename?: 'PurchaseReceipt_Key';
}

export interface RegisterBusinessOwnerData {
  business_insert: Business_Key;
  branch_insert: Branch_Key;
  userProfile_insert: UserProfile_Key;
  role_insert: Role_Key;
  businessMembership_insert: BusinessMembership_Key;
  userRole_insert: UserRole_Key;
  businessSubscription_insert: BusinessSubscription_Key;
}

export interface RegisterBusinessOwnerVariables {
  businessId: UUIDString;
  businessName: string;
  businessSlug: string;
  businessEmail: string;
  businessPhone?: string | null;
  businessType?: string | null;
  currency: string;
  taxIdentifier?: string | null;
  branchId: UUIDString;
  branchName: string;
  branchCode: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  timezone: string;
  userId: UUIDString;
  authUid: string;
  ownerEmail: string;
  ownerPhone?: string | null;
  ownerFullName: string;
  roleId: UUIDString;
  membershipId: UUIDString;
  planCode: string;
  billingCycle: string;
  subscriptionStatus: string;
  maxBranches: number;
  maxUsers: number;
}

export interface RoleModulePermission_Key {
  id: UUIDString;
  __typename?: 'RoleModulePermission_Key';
}

export interface Role_Key {
  id: UUIDString;
  __typename?: 'Role_Key';
}

export interface SaleItem_Key {
  id: UUIDString;
  __typename?: 'SaleItem_Key';
}

export interface SaleOrder_Key {
  id: UUIDString;
  __typename?: 'SaleOrder_Key';
}

export interface SalePayment_Key {
  id: UUIDString;
  __typename?: 'SalePayment_Key';
}

export interface SaleReturn_Key {
  id: UUIDString;
  __typename?: 'SaleReturn_Key';
}

export interface StockMovement_Key {
  id: UUIDString;
  __typename?: 'StockMovement_Key';
}

export interface StockTransfer_Key {
  id: UUIDString;
  __typename?: 'StockTransfer_Key';
}

export interface SubscriptionPayment_Key {
  id: UUIDString;
  __typename?: 'SubscriptionPayment_Key';
}

export interface SubscriptionPlan_Key {
  id: UUIDString;
  __typename?: 'SubscriptionPlan_Key';
}

export interface SupplierPayment_Key {
  id: UUIDString;
  __typename?: 'SupplierPayment_Key';
}

export interface Supplier_Key {
  id: UUIDString;
  __typename?: 'Supplier_Key';
}

export interface SupportTicketMessage_Key {
  id: UUIDString;
  __typename?: 'SupportTicketMessage_Key';
}

export interface SupportTicket_Key {
  id: UUIDString;
  __typename?: 'SupportTicket_Key';
}

export interface UpdateBranchData {
  branch_update?: Branch_Key | null;
}

export interface UpdateBranchVariables {
  id: UUIDString;
  name: string;
  code: string;
  phone?: string | null;
  email?: string | null;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  timezone: string;
  operatingHours?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}

export interface UpdateBusinessProfileData {
  business_update?: Business_Key | null;
}

export interface UpdateBusinessProfileVariables {
  id: UUIDString;
  name: string;
  businessType?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  email: string;
  phone?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country: string;
  timezone: string;
  currency: string;
  taxIdentifier?: string | null;
  taxRate?: number | null;
  operatingHours?: string | null;
  updatedAt: TimestampString;
}

export interface UpdateCustomerData {
  customer_update?: Customer_Key | null;
}

export interface UpdateCustomerVariables {
  id: UUIDString;
  branchId?: UUIDString | null;
  fullName: string;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  segment: string;
  loyaltyTier: string;
  loyaltyPoints: number;
  notes?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}

export interface UpdateGstRegistrationData {
  gstRegistration_update?: GstRegistration_Key | null;
}

export interface UpdateGstRegistrationVariables {
  id: UUIDString;
  gstin: string;
  legalName: string;
  registrationType: string;
  state: string;
  addressLine1: string;
  city?: string | null;
  postalCode?: string | null;
  isDefault: boolean;
  isActive: boolean;
  updatedAt: TimestampString;
}

export interface UpdateProductCategoryData {
  productCategory_update?: ProductCategory_Key | null;
}

export interface UpdateProductCategoryVariables {
  id: UUIDString;
  name: string;
  description?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}

export interface UpdateProductData {
  product_update?: Product_Key | null;
}

export interface UpdateProductVariables {
  id: UUIDString;
  branchId?: UUIDString | null;
  categoryId?: UUIDString | null;
  name: string;
  sku: string;
  barcode?: string | null;
  description?: string | null;
  brand?: string | null;
  unit: string;
  productType: string;
  costPrice: number;
  sellingPrice: number;
  taxRate?: number | null;
  taxInclusive: boolean;
  hsnCode?: string | null;
  taxClassification: string;
  imageUrl?: string | null;
  variantsJson?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}

export interface UpdateSupplierData {
  supplier_update?: Supplier_Key | null;
}

export interface UpdateSupplierVariables {
  id: UUIDString;
  branchId?: UUIDString | null;
  companyName: string;
  contactPerson?: string | null;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  taxIdentifier?: string | null;
  notes?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}

export interface UpdateUserLastLoginData {
  userProfile_update?: UserProfile_Key | null;
}

export interface UpdateUserLastLoginVariables {
  id: UUIDString;
  lastLoginAt: TimestampString;
}

export interface UserProfile_Key {
  id: UUIDString;
  __typename?: 'UserProfile_Key';
}

export interface UserRole_Key {
  id: UUIDString;
  __typename?: 'UserRole_Key';
}

interface CreateBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateBusinessVariables): MutationRef<CreateBusinessData, CreateBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateBusinessVariables): MutationRef<CreateBusinessData, CreateBusinessVariables>;
  operationName: string;
}
export const createBusinessRef: CreateBusinessRef;

export function createBusiness(vars: CreateBusinessVariables): MutationPromise<CreateBusinessData, CreateBusinessVariables>;
export function createBusiness(dc: DataConnect, vars: CreateBusinessVariables): MutationPromise<CreateBusinessData, CreateBusinessVariables>;

interface CreateBranchRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateBranchVariables): MutationRef<CreateBranchData, CreateBranchVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateBranchVariables): MutationRef<CreateBranchData, CreateBranchVariables>;
  operationName: string;
}
export const createBranchRef: CreateBranchRef;

export function createBranch(vars: CreateBranchVariables): MutationPromise<CreateBranchData, CreateBranchVariables>;
export function createBranch(dc: DataConnect, vars: CreateBranchVariables): MutationPromise<CreateBranchData, CreateBranchVariables>;

interface UpdateBranchRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateBranchVariables): MutationRef<UpdateBranchData, UpdateBranchVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateBranchVariables): MutationRef<UpdateBranchData, UpdateBranchVariables>;
  operationName: string;
}
export const updateBranchRef: UpdateBranchRef;

export function updateBranch(vars: UpdateBranchVariables): MutationPromise<UpdateBranchData, UpdateBranchVariables>;
export function updateBranch(dc: DataConnect, vars: UpdateBranchVariables): MutationPromise<UpdateBranchData, UpdateBranchVariables>;

interface CreateUserProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateUserProfileVariables): MutationRef<CreateUserProfileData, CreateUserProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateUserProfileVariables): MutationRef<CreateUserProfileData, CreateUserProfileVariables>;
  operationName: string;
}
export const createUserProfileRef: CreateUserProfileRef;

export function createUserProfile(vars: CreateUserProfileVariables): MutationPromise<CreateUserProfileData, CreateUserProfileVariables>;
export function createUserProfile(dc: DataConnect, vars: CreateUserProfileVariables): MutationPromise<CreateUserProfileData, CreateUserProfileVariables>;

interface CreateRoleRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateRoleVariables): MutationRef<CreateRoleData, CreateRoleVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateRoleVariables): MutationRef<CreateRoleData, CreateRoleVariables>;
  operationName: string;
}
export const createRoleRef: CreateRoleRef;

export function createRole(vars: CreateRoleVariables): MutationPromise<CreateRoleData, CreateRoleVariables>;
export function createRole(dc: DataConnect, vars: CreateRoleVariables): MutationPromise<CreateRoleData, CreateRoleVariables>;

interface CreateBusinessMembershipRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateBusinessMembershipVariables): MutationRef<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateBusinessMembershipVariables): MutationRef<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;
  operationName: string;
}
export const createBusinessMembershipRef: CreateBusinessMembershipRef;

export function createBusinessMembership(vars: CreateBusinessMembershipVariables): MutationPromise<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;
export function createBusinessMembership(dc: DataConnect, vars: CreateBusinessMembershipVariables): MutationPromise<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;

interface CreateUserRoleRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateUserRoleVariables): MutationRef<CreateUserRoleData, CreateUserRoleVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateUserRoleVariables): MutationRef<CreateUserRoleData, CreateUserRoleVariables>;
  operationName: string;
}
export const createUserRoleRef: CreateUserRoleRef;

export function createUserRole(vars: CreateUserRoleVariables): MutationPromise<CreateUserRoleData, CreateUserRoleVariables>;
export function createUserRole(dc: DataConnect, vars: CreateUserRoleVariables): MutationPromise<CreateUserRoleData, CreateUserRoleVariables>;

interface UpdateUserLastLoginRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateUserLastLoginVariables): MutationRef<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateUserLastLoginVariables): MutationRef<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;
  operationName: string;
}
export const updateUserLastLoginRef: UpdateUserLastLoginRef;

export function updateUserLastLogin(vars: UpdateUserLastLoginVariables): MutationPromise<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;
export function updateUserLastLogin(dc: DataConnect, vars: UpdateUserLastLoginVariables): MutationPromise<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;

interface RegisterBusinessOwnerRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: RegisterBusinessOwnerVariables): MutationRef<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: RegisterBusinessOwnerVariables): MutationRef<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;
  operationName: string;
}
export const registerBusinessOwnerRef: RegisterBusinessOwnerRef;

export function registerBusinessOwner(vars: RegisterBusinessOwnerVariables): MutationPromise<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;
export function registerBusinessOwner(dc: DataConnect, vars: RegisterBusinessOwnerVariables): MutationPromise<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;

interface UpdateBusinessProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateBusinessProfileVariables): MutationRef<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateBusinessProfileVariables): MutationRef<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;
  operationName: string;
}
export const updateBusinessProfileRef: UpdateBusinessProfileRef;

export function updateBusinessProfile(vars: UpdateBusinessProfileVariables): MutationPromise<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;
export function updateBusinessProfile(dc: DataConnect, vars: UpdateBusinessProfileVariables): MutationPromise<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;

interface CreateCustomerRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateCustomerVariables): MutationRef<CreateCustomerData, CreateCustomerVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateCustomerVariables): MutationRef<CreateCustomerData, CreateCustomerVariables>;
  operationName: string;
}
export const createCustomerRef: CreateCustomerRef;

export function createCustomer(vars: CreateCustomerVariables): MutationPromise<CreateCustomerData, CreateCustomerVariables>;
export function createCustomer(dc: DataConnect, vars: CreateCustomerVariables): MutationPromise<CreateCustomerData, CreateCustomerVariables>;

interface UpdateCustomerRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateCustomerVariables): MutationRef<UpdateCustomerData, UpdateCustomerVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateCustomerVariables): MutationRef<UpdateCustomerData, UpdateCustomerVariables>;
  operationName: string;
}
export const updateCustomerRef: UpdateCustomerRef;

export function updateCustomer(vars: UpdateCustomerVariables): MutationPromise<UpdateCustomerData, UpdateCustomerVariables>;
export function updateCustomer(dc: DataConnect, vars: UpdateCustomerVariables): MutationPromise<UpdateCustomerData, UpdateCustomerVariables>;

interface CreateProductCategoryRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProductCategoryVariables): MutationRef<CreateProductCategoryData, CreateProductCategoryVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateProductCategoryVariables): MutationRef<CreateProductCategoryData, CreateProductCategoryVariables>;
  operationName: string;
}
export const createProductCategoryRef: CreateProductCategoryRef;

export function createProductCategory(vars: CreateProductCategoryVariables): MutationPromise<CreateProductCategoryData, CreateProductCategoryVariables>;
export function createProductCategory(dc: DataConnect, vars: CreateProductCategoryVariables): MutationPromise<CreateProductCategoryData, CreateProductCategoryVariables>;

interface UpdateProductCategoryRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProductCategoryVariables): MutationRef<UpdateProductCategoryData, UpdateProductCategoryVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateProductCategoryVariables): MutationRef<UpdateProductCategoryData, UpdateProductCategoryVariables>;
  operationName: string;
}
export const updateProductCategoryRef: UpdateProductCategoryRef;

export function updateProductCategory(vars: UpdateProductCategoryVariables): MutationPromise<UpdateProductCategoryData, UpdateProductCategoryVariables>;
export function updateProductCategory(dc: DataConnect, vars: UpdateProductCategoryVariables): MutationPromise<UpdateProductCategoryData, UpdateProductCategoryVariables>;

interface CreateProductRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProductVariables): MutationRef<CreateProductData, CreateProductVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateProductVariables): MutationRef<CreateProductData, CreateProductVariables>;
  operationName: string;
}
export const createProductRef: CreateProductRef;

export function createProduct(vars: CreateProductVariables): MutationPromise<CreateProductData, CreateProductVariables>;
export function createProduct(dc: DataConnect, vars: CreateProductVariables): MutationPromise<CreateProductData, CreateProductVariables>;

interface UpdateProductRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProductVariables): MutationRef<UpdateProductData, UpdateProductVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateProductVariables): MutationRef<UpdateProductData, UpdateProductVariables>;
  operationName: string;
}
export const updateProductRef: UpdateProductRef;

export function updateProduct(vars: UpdateProductVariables): MutationPromise<UpdateProductData, UpdateProductVariables>;
export function updateProduct(dc: DataConnect, vars: UpdateProductVariables): MutationPromise<UpdateProductData, UpdateProductVariables>;

interface CreateSupplierRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateSupplierVariables): MutationRef<CreateSupplierData, CreateSupplierVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateSupplierVariables): MutationRef<CreateSupplierData, CreateSupplierVariables>;
  operationName: string;
}
export const createSupplierRef: CreateSupplierRef;

export function createSupplier(vars: CreateSupplierVariables): MutationPromise<CreateSupplierData, CreateSupplierVariables>;
export function createSupplier(dc: DataConnect, vars: CreateSupplierVariables): MutationPromise<CreateSupplierData, CreateSupplierVariables>;

interface UpdateSupplierRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateSupplierVariables): MutationRef<UpdateSupplierData, UpdateSupplierVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateSupplierVariables): MutationRef<UpdateSupplierData, UpdateSupplierVariables>;
  operationName: string;
}
export const updateSupplierRef: UpdateSupplierRef;

export function updateSupplier(vars: UpdateSupplierVariables): MutationPromise<UpdateSupplierData, UpdateSupplierVariables>;
export function updateSupplier(dc: DataConnect, vars: UpdateSupplierVariables): MutationPromise<UpdateSupplierData, UpdateSupplierVariables>;

interface CreateGstRegistrationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateGstRegistrationVariables): MutationRef<CreateGstRegistrationData, CreateGstRegistrationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateGstRegistrationVariables): MutationRef<CreateGstRegistrationData, CreateGstRegistrationVariables>;
  operationName: string;
}
export const createGstRegistrationRef: CreateGstRegistrationRef;

export function createGstRegistration(vars: CreateGstRegistrationVariables): MutationPromise<CreateGstRegistrationData, CreateGstRegistrationVariables>;
export function createGstRegistration(dc: DataConnect, vars: CreateGstRegistrationVariables): MutationPromise<CreateGstRegistrationData, CreateGstRegistrationVariables>;

interface UpdateGstRegistrationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateGstRegistrationVariables): MutationRef<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateGstRegistrationVariables): MutationRef<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;
  operationName: string;
}
export const updateGstRegistrationRef: UpdateGstRegistrationRef;

export function updateGstRegistration(vars: UpdateGstRegistrationVariables): MutationPromise<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;
export function updateGstRegistration(dc: DataConnect, vars: UpdateGstRegistrationVariables): MutationPromise<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;

interface DeleteGstRegistrationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteGstRegistrationVariables): MutationRef<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteGstRegistrationVariables): MutationRef<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;
  operationName: string;
}
export const deleteGstRegistrationRef: DeleteGstRegistrationRef;

export function deleteGstRegistration(vars: DeleteGstRegistrationVariables): MutationPromise<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;
export function deleteGstRegistration(dc: DataConnect, vars: DeleteGstRegistrationVariables): MutationPromise<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;

interface DismissPlatformAnnouncementRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DismissPlatformAnnouncementVariables): MutationRef<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DismissPlatformAnnouncementVariables): MutationRef<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;
  operationName: string;
}
export const dismissPlatformAnnouncementRef: DismissPlatformAnnouncementRef;

export function dismissPlatformAnnouncement(vars: DismissPlatformAnnouncementVariables): MutationPromise<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;
export function dismissPlatformAnnouncement(dc: DataConnect, vars: DismissPlatformAnnouncementVariables): MutationPromise<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;

interface GetBusinessBySlugRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBusinessBySlugVariables): QueryRef<GetBusinessBySlugData, GetBusinessBySlugVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetBusinessBySlugVariables): QueryRef<GetBusinessBySlugData, GetBusinessBySlugVariables>;
  operationName: string;
}
export const getBusinessBySlugRef: GetBusinessBySlugRef;

export function getBusinessBySlug(vars: GetBusinessBySlugVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessBySlugData, GetBusinessBySlugVariables>;
export function getBusinessBySlug(dc: DataConnect, vars: GetBusinessBySlugVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessBySlugData, GetBusinessBySlugVariables>;

interface ListBranchesByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListBranchesByBusinessVariables): QueryRef<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListBranchesByBusinessVariables): QueryRef<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;
  operationName: string;
}
export const listBranchesByBusinessRef: ListBranchesByBusinessRef;

export function listBranchesByBusiness(vars: ListBranchesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;
export function listBranchesByBusiness(dc: DataConnect, vars: ListBranchesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;

interface GetBranchByIdRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBranchByIdVariables): QueryRef<GetBranchByIdData, GetBranchByIdVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetBranchByIdVariables): QueryRef<GetBranchByIdData, GetBranchByIdVariables>;
  operationName: string;
}
export const getBranchByIdRef: GetBranchByIdRef;

export function getBranchById(vars: GetBranchByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByIdData, GetBranchByIdVariables>;
export function getBranchById(dc: DataConnect, vars: GetBranchByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByIdData, GetBranchByIdVariables>;

interface GetBranchByCodeRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBranchByCodeVariables): QueryRef<GetBranchByCodeData, GetBranchByCodeVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetBranchByCodeVariables): QueryRef<GetBranchByCodeData, GetBranchByCodeVariables>;
  operationName: string;
}
export const getBranchByCodeRef: GetBranchByCodeRef;

export function getBranchByCode(vars: GetBranchByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByCodeData, GetBranchByCodeVariables>;
export function getBranchByCode(dc: DataConnect, vars: GetBranchByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByCodeData, GetBranchByCodeVariables>;

interface ListMembershipsByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListMembershipsByBusinessVariables): QueryRef<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListMembershipsByBusinessVariables): QueryRef<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;
  operationName: string;
}
export const listMembershipsByBusinessRef: ListMembershipsByBusinessRef;

export function listMembershipsByBusiness(vars: ListMembershipsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;
export function listMembershipsByBusiness(dc: DataConnect, vars: ListMembershipsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;

interface GetUserProfileByAuthUidRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetUserProfileByAuthUidVariables): QueryRef<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetUserProfileByAuthUidVariables): QueryRef<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;
  operationName: string;
}
export const getUserProfileByAuthUidRef: GetUserProfileByAuthUidRef;

export function getUserProfileByAuthUid(vars: GetUserProfileByAuthUidVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;
export function getUserProfileByAuthUid(dc: DataConnect, vars: GetUserProfileByAuthUidVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;

interface GetUserProfileByPhoneRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetUserProfileByPhoneVariables): QueryRef<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetUserProfileByPhoneVariables): QueryRef<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;
  operationName: string;
}
export const getUserProfileByPhoneRef: GetUserProfileByPhoneRef;

export function getUserProfileByPhone(vars: GetUserProfileByPhoneVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;
export function getUserProfileByPhone(dc: DataConnect, vars: GetUserProfileByPhoneVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;

interface ListMembershipsByUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListMembershipsByUserVariables): QueryRef<ListMembershipsByUserData, ListMembershipsByUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListMembershipsByUserVariables): QueryRef<ListMembershipsByUserData, ListMembershipsByUserVariables>;
  operationName: string;
}
export const listMembershipsByUserRef: ListMembershipsByUserRef;

export function listMembershipsByUser(vars: ListMembershipsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByUserData, ListMembershipsByUserVariables>;
export function listMembershipsByUser(dc: DataConnect, vars: ListMembershipsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByUserData, ListMembershipsByUserVariables>;

interface ListUserRolesByMembershipRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListUserRolesByMembershipVariables): QueryRef<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListUserRolesByMembershipVariables): QueryRef<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;
  operationName: string;
}
export const listUserRolesByMembershipRef: ListUserRolesByMembershipRef;

export function listUserRolesByMembership(vars: ListUserRolesByMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;
export function listUserRolesByMembership(dc: DataConnect, vars: ListUserRolesByMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;

interface GetSubscriptionByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetSubscriptionByBusinessVariables): QueryRef<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetSubscriptionByBusinessVariables): QueryRef<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;
  operationName: string;
}
export const getSubscriptionByBusinessRef: GetSubscriptionByBusinessRef;

export function getSubscriptionByBusiness(vars: GetSubscriptionByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;
export function getSubscriptionByBusiness(dc: DataConnect, vars: GetSubscriptionByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;

interface GetBusinessDetailsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBusinessDetailsVariables): QueryRef<GetBusinessDetailsData, GetBusinessDetailsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetBusinessDetailsVariables): QueryRef<GetBusinessDetailsData, GetBusinessDetailsVariables>;
  operationName: string;
}
export const getBusinessDetailsRef: GetBusinessDetailsRef;

export function getBusinessDetails(vars: GetBusinessDetailsVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessDetailsData, GetBusinessDetailsVariables>;
export function getBusinessDetails(dc: DataConnect, vars: GetBusinessDetailsVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessDetailsData, GetBusinessDetailsVariables>;

interface ListCustomersByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListCustomersByBusinessVariables): QueryRef<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListCustomersByBusinessVariables): QueryRef<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;
  operationName: string;
}
export const listCustomersByBusinessRef: ListCustomersByBusinessRef;

export function listCustomersByBusiness(vars: ListCustomersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;
export function listCustomersByBusiness(dc: DataConnect, vars: ListCustomersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;

interface GetCustomerByIdRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetCustomerByIdVariables): QueryRef<GetCustomerByIdData, GetCustomerByIdVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetCustomerByIdVariables): QueryRef<GetCustomerByIdData, GetCustomerByIdVariables>;
  operationName: string;
}
export const getCustomerByIdRef: GetCustomerByIdRef;

export function getCustomerById(vars: GetCustomerByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetCustomerByIdData, GetCustomerByIdVariables>;
export function getCustomerById(dc: DataConnect, vars: GetCustomerByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetCustomerByIdData, GetCustomerByIdVariables>;

interface ListProductCategoriesByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProductCategoriesByBusinessVariables): QueryRef<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListProductCategoriesByBusinessVariables): QueryRef<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;
  operationName: string;
}
export const listProductCategoriesByBusinessRef: ListProductCategoriesByBusinessRef;

export function listProductCategoriesByBusiness(vars: ListProductCategoriesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;
export function listProductCategoriesByBusiness(dc: DataConnect, vars: ListProductCategoriesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;

interface ListProductsByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProductsByBusinessVariables): QueryRef<ListProductsByBusinessData, ListProductsByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListProductsByBusinessVariables): QueryRef<ListProductsByBusinessData, ListProductsByBusinessVariables>;
  operationName: string;
}
export const listProductsByBusinessRef: ListProductsByBusinessRef;

export function listProductsByBusiness(vars: ListProductsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductsByBusinessData, ListProductsByBusinessVariables>;
export function listProductsByBusiness(dc: DataConnect, vars: ListProductsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductsByBusinessData, ListProductsByBusinessVariables>;

interface GetProductByIdRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProductByIdVariables): QueryRef<GetProductByIdData, GetProductByIdVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetProductByIdVariables): QueryRef<GetProductByIdData, GetProductByIdVariables>;
  operationName: string;
}
export const getProductByIdRef: GetProductByIdRef;

export function getProductById(vars: GetProductByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetProductByIdData, GetProductByIdVariables>;
export function getProductById(dc: DataConnect, vars: GetProductByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetProductByIdData, GetProductByIdVariables>;

interface ListSuppliersByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListSuppliersByBusinessVariables): QueryRef<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListSuppliersByBusinessVariables): QueryRef<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;
  operationName: string;
}
export const listSuppliersByBusinessRef: ListSuppliersByBusinessRef;

export function listSuppliersByBusiness(vars: ListSuppliersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;
export function listSuppliersByBusiness(dc: DataConnect, vars: ListSuppliersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;

interface GetSupplierByIdRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetSupplierByIdVariables): QueryRef<GetSupplierByIdData, GetSupplierByIdVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetSupplierByIdVariables): QueryRef<GetSupplierByIdData, GetSupplierByIdVariables>;
  operationName: string;
}
export const getSupplierByIdRef: GetSupplierByIdRef;

export function getSupplierById(vars: GetSupplierByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetSupplierByIdData, GetSupplierByIdVariables>;
export function getSupplierById(dc: DataConnect, vars: GetSupplierByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetSupplierByIdData, GetSupplierByIdVariables>;

interface ListGstRegistrationsByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListGstRegistrationsByBusinessVariables): QueryRef<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListGstRegistrationsByBusinessVariables): QueryRef<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;
  operationName: string;
}
export const listGstRegistrationsByBusinessRef: ListGstRegistrationsByBusinessRef;

export function listGstRegistrationsByBusiness(vars: ListGstRegistrationsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;
export function listGstRegistrationsByBusiness(dc: DataConnect, vars: ListGstRegistrationsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;

interface ListSupportTicketsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListSupportTicketsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListSupportTicketsData, undefined>;
  operationName: string;
}
export const listSupportTicketsRef: ListSupportTicketsRef;

export function listSupportTickets(options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsData, undefined>;
export function listSupportTickets(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsData, undefined>;

interface ListSupportTicketsByBusinessRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListSupportTicketsByBusinessVariables): QueryRef<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListSupportTicketsByBusinessVariables): QueryRef<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;
  operationName: string;
}
export const listSupportTicketsByBusinessRef: ListSupportTicketsByBusinessRef;

export function listSupportTicketsByBusiness(vars: ListSupportTicketsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;
export function listSupportTicketsByBusiness(dc: DataConnect, vars: ListSupportTicketsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;

interface ListSupportTicketMessagesRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListSupportTicketMessagesVariables): QueryRef<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListSupportTicketMessagesVariables): QueryRef<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;
  operationName: string;
}
export const listSupportTicketMessagesRef: ListSupportTicketMessagesRef;

export function listSupportTicketMessages(vars: ListSupportTicketMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;
export function listSupportTicketMessages(dc: DataConnect, vars: ListSupportTicketMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;

interface ListPlatformAnnouncementsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListPlatformAnnouncementsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListPlatformAnnouncementsData, undefined>;
  operationName: string;
}
export const listPlatformAnnouncementsRef: ListPlatformAnnouncementsRef;

export function listPlatformAnnouncements(options?: ExecuteQueryOptions): QueryPromise<ListPlatformAnnouncementsData, undefined>;
export function listPlatformAnnouncements(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListPlatformAnnouncementsData, undefined>;

interface ListAnnouncementDismissalsForUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListAnnouncementDismissalsForUserVariables): QueryRef<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListAnnouncementDismissalsForUserVariables): QueryRef<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;
  operationName: string;
}
export const listAnnouncementDismissalsForUserRef: ListAnnouncementDismissalsForUserRef;

export function listAnnouncementDismissalsForUser(vars: ListAnnouncementDismissalsForUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;
export function listAnnouncementDismissalsForUser(dc: DataConnect, vars: ListAnnouncementDismissalsForUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;

