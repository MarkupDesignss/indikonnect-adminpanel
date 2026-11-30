import apiClient from "../client";

// =====================================================
// PROFILE TYPES
// =====================================================

export interface BusinessProfile {
  id: number;
  user_id: number;
  gst_in?: string | null;
  company_name?: string | null;

  aadhaar_verified: boolean | number;
  aadhaar_verified_at: string | null;
  aadhaar_consent: boolean | number;

  pan_verified: boolean | number;
  pan_verified_at: string | null;

  bank_ifsc: string | null;
  bank_name: string | null;
  title: string | null;
  type_of_entity: string | null;
  branch_name: string | null;
  account_type: string | null;
  bank_verified: boolean | number;
  bank_holder_name: string | null;

  kyc_status: string | null;
  kyc_status_updated_at?: string | null;
  application_status: string | null;

  location_consent: boolean | number;
  location_consent_at: string | null;
  latitude: string | null;
  longitude: string | null;
  pincode?: string | null;
  city?: string | null;
  state?: string | null;

  registration_completed: boolean | number;
  submitted_at: string | null;
  reviewed_at: string | null;
  withdrawn_at?: string | null;
  reviewed_by: number | null;
  rejection_reason: string | null;
  terms_accepted_at: string | null;

  created_at: string;
  updated_at: string;

  encrypted_aadhaar?: string | null;
  encrypted_pan?: string | null;
  encrypted_bank_account?: string | null;
  aadhaar_hash?: string | null;
  pan_hash?: string | null;
}

export interface DistributorProfile extends Partial<BusinessProfile> {
  id: number;
  user_id: number;
  gst_in?: string | null;
  company_name?: string | null;
  aadhaar_verified?: boolean | number;
  pan_verified?: boolean | number;
  bank_verified?: boolean | number;
  kyc_status?: string | null;
  application_status?: string | null;
}

export interface IgnitePayoutSummary {
  ba_id?: string | null;
  member_id?: number | null;
  rank_no?: number | null;
  membership_status?: string | null;
  cash_bal?: string | number | null;
  green_bal?: string | number | null;
  yellow_bal?: string | number | null;
  blue_bal?: string | number | null;
  allow_withdraw?: boolean | null;
  qualified_at?: string | null;
  total_steps?: number | null;
  cv_left?: string | number | null;
  cv_right?: string | number | null;
  floating_cv_left?: string | number | null;
  floating_cv_right?: string | number | null;
  last_payout_at?: string | null;
  last_payout_amount?: string | number | null;
  last_week_payout?: string | number | null;
  ignite_error?: string | null;
}

export interface Beneficiary {
  id?: number | null;
  user_id?: number | null;
  full_name?: string | null;
  relationship?: string | null;
  age?: number | string | null;
}

// =====================================================
// REGISTERED USER
// =====================================================

export interface RegisteredUser {
  id: number;
  distributor_id: string | null;

  full_name: string | null;
  email: string;
  phone: string | null;
  phone_verified_at: string | null;

  country: string | null;
  date_of_birth: string | null;
  account_type: "customer" | "distributor" | string;

  terms_condition: boolean | number;
  otp?: string | null;
  otp_expires_at?: string | null;
  temp_verification_token?: string | null;
  otp_verified_at?: string | null;
  email_verified_at: string | null;
  email_otp?: string | null;
  email_otp_expires_at?: string | null;

  phone_verified: boolean | number;
  aadhaar_last4: string | null;
  pan_last4: string | null;
  account_last4: string | null;

  accept_terms: boolean | number;
  accept_agreement: boolean | number;
  accept_code_of_conduct: boolean | number;
  location_consent_given: boolean | number;

  is_registered: boolean;
  is_active: boolean;
  profile_picture: string | null;

  role_id: number | null;
  sponsor_id: string | null;
  preferred_placement_ba_id?: string | number | null;
  placement_tracking_centre?: string | null;
  placement_leg: string | null;

  kyc_status?: string | null;
  kyc_status_updated_at?: string | null;
  distributor_status?: string | null;
  activation_date: string | null;
  registration_step: number;
  temp_token?: string | null;
  registration_completed_at: string | null;

  created_at: string;
  updated_at: string;
  role: any | null;

  business_profile?: BusinessProfile | null;
  distributor_profile?: DistributorProfile | null;

  // Payout fields may be returned using either key, depending on endpoint/version.
  ignite_payout?: IgnitePayoutSummary | null;
  ignite_payout_summary?: IgnitePayoutSummary | null;
  withdraw_hold?: boolean | number | null;

  beneficiaries?: Beneficiary[] | null;

  // Older endpoints may still send additional user/KYC fields.
  complete_pan_card?: string | null;
  complete_aadhar_card?: string | null;
  complete_bank_account?: string | null;
  buyback_untill?: string | null;
  gst_in?: string | null;

  [key: string]: any;
}

// =====================================================
// PAGINATION
// =====================================================

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  next_page: string | null;
  prev_page: string | null;
}

// API now returns stat cards as objects: { label, value, sub }.
export interface RegisteredUserStatItem {
  label?: string;
  value?: number | string | null;
  sub?: string;
}

export type RegisteredUserStatValue =
  | RegisteredUserStatItem
  | number
  | string
  | null
  | undefined;

export interface RegisteredUsersStats {
  total_users?: RegisteredUserStatValue;
  active_users?: RegisteredUserStatValue;
  inactive_users?: RegisteredUserStatValue;
  distributors?: RegisteredUserStatValue;
  total_customers?: RegisteredUserStatValue;
  customers?: RegisteredUserStatValue;

  // Backward compatibility with the previous API response.
  total?: number;
  active?: number;
  inactive?: number;
}

export interface RegisteredUsersParams {
  page?: number;
  per_page?: number;
  search?: string;
  filter?: "customer" | "distributor" | "active" | "inactive";
}

export interface RegisteredUsersPayload {
  data?: RegisteredUser[];
  users?: RegisteredUser[];
  pagination?: PaginationMeta;
  stats?: RegisteredUsersStats;
  [key: string]: any;
}

export interface RegisteredUsersResponse {
  success: boolean;
  message: string;
  data: RegisteredUser[] | RegisteredUsersPayload | null;
  pagination?: PaginationMeta;
  stats?: RegisteredUsersStats;
}

export interface RegisteredUserDetailResponse {
  success: boolean;
  message: string;
  data: RegisteredUser[] | RegisteredUser | null;
}

export interface UserStatusResponse {
  success: boolean;
  message: string;
  data: {
    user_id: number;
    is_active: boolean;
    status: string;
  };
}

export interface DistributorStatusResponse {
  success: boolean;
  message: string;
  data?: {
    user_id?: number;
    distributor_id?: string | number;
    is_active?: boolean;
    status?: string;
    kyc_status?: string;
  };
}

// =====================================================
// WITHDRAW HOLD / RELEASE
// =====================================================

export interface WithdrawHoldRequest {
  from_date: string;
  to_date: string;
}

export interface WithdrawHoldResponse {
  success: boolean;
  message: string;
  data?: {
    user_id?: number;
    distributor_id?: string | number;
    withdraw_hold?: boolean | number;
    from_date?: string;
    to_date?: string;
    status?: string;
  };
}

export interface WithdrawReleaseResponse {
  success: boolean;
  message: string;
  data?: {
    user_id?: number;
    distributor_id?: string | number;
    withdraw_hold?: boolean | number;
    status?: string;
  };
}

// =====================================================
// CREATE DISTRIBUTOR
// =====================================================

export interface CreateDistributorRequest {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
  country: string;
  date_of_birth: string;
  terms_condition: number;

  distributor_id: string;
  company_name: string;
  gst_in: string;
  sponsor_id: string;
  placement_leg: string;

  encrypted_aadhaar: string;
  aadhaar_consent: number;
  encrypted_pan: string;

  bank_holder_name: string;
  bank_name: string;
  title: string;
  type_of_entity: string;
  branch_name: string;
  encrypted_bank_account: string;
  confirm_account_number: string;
  bank_ifsc: string;
  account_type: string;

  location_consent: number;
  latitude: number;
  longitude: number;

  accept_terms: number;
  accept_agreement: number;
  accept_code_of_conduct: number;
  distributor_status: string;
}

export interface CreateDistributorResponse {
  success: boolean;
  message: string;
  data?: {
    user: RegisteredUser;
  };
}

// =====================================================
// API
// =====================================================

const userManagementApi = {
  /**
   * Backend search + pagination.
   * Search is sent to the server (not filtered only on the current page).
   */
  getRegisteredUsers: (params?: RegisteredUsersParams) => {
    const normalizedParams: RegisteredUsersParams = {
      ...params,
      search: params?.search?.trim() || undefined,
    };

    return apiClient.get<RegisteredUsersResponse>(
      "/admin/registered-users",
      { params: normalizedParams },
    );
  },

  getUserById: (id: number) =>
    apiClient.get<RegisteredUserDetailResponse>(
      `/admin/registered-users/${id}`,
    ),

  updateUserStatus: (id: number, is_active: boolean) =>
    apiClient.post<UserStatusResponse>(
      `/admin/update-user-status/${id}`,
      { is_active },
    ),

  updateDistributorStatus: (id: number, kyc_status: string) =>
    apiClient.post<DistributorStatusResponse>(
      `/admin/distributors/${id}/status`,
      { kyc_status },
    ),

  createDistributor: (data: CreateDistributorRequest) =>
    apiClient.post<CreateDistributorResponse>("/admin/users", data),

  holdDistributorWithdrawals: (
    id: number,
    payload: WithdrawHoldRequest,
  ) =>
    apiClient.post<WithdrawHoldResponse>(
      `/admin/distributors/${id}/withdraw-hold`,
      payload,
    ),

  releaseDistributorWithdrawals: (id: number) =>
    apiClient.post<WithdrawReleaseResponse>(
      `/admin/distributors/${id}/withdraw-release`,
    ),
};

export default userManagementApi;
