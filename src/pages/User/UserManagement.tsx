import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiRefreshCw,
  FiEye,
  FiX,
  FiUser,
  FiUsers,
  FiUserCheck,
  FiUserX,
  FiChevronLeft,
  FiChevronRight,
  FiCalendar,
  FiShield,
  FiCreditCard,
  FiBriefcase,
  FiCheckCircle,
  FiAlertCircle,
  FiChevronDown,
  FiDownload,
  FiLock,
  FiUnlock,
  FiClock,
  FiPhone,
  FiMail,
  FiGitBranch,
} from "react-icons/fi";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

import GlobalModal from "@/components/common/GlobalModal";
import CreateDistributorModal from "./CreateDistributorModal";
import userManagementApi, {
  RegisteredUser,
  PaginationMeta,
  RegisteredUsersStats,
  RegisteredUsersParams,
  RegisteredUserStatValue,
  DistributorProfile,
  BusinessProfile,
} from "../../api/endpoints/user";
import { usePermissions } from "../../pages/permissions/usePermissions";
import logoApi from "../../api/endpoints/logoApi";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

const ITEMS_PER_PAGE = 20;
const EXPORT_PER_PAGE = 500;
const SEARCH_DEBOUNCE_MS = 500;
const TOTAL_REGISTRATION_STEPS = 7;
const DROPDOWN_Z_INDEX = 2147483000;

type UserFilter = "all" | "customer" | "distributor" | "active" | "inactive";
type PageItem = number | "ellipsis";

type KycProfileLike = (BusinessProfile | DistributorProfile) & {
  complete_bank_account?: string | null;
  complete_pan_card?: string | null;
  complete_aadhar_card?: string | null;
  [key: string]: any;
};

type UserWithExtras = RegisteredUser & {
  ba_id?: string | number | null;
  business_profile?: KycProfileLike | null;
  distributor_profile?: KycProfileLike | null;
  beneficiaries?: Array<{
    id?: number | null;
    user_id?: number | null;
    full_name?: string | null;
    relationship?: string | null;
    age?: number | string | null;
  }> | null;
  complete_pan_card?: string | null;
  complete_aadhar_card?: string | null;
  complete_bank_account?: string | null;
  buyback_untill?: string | null;
  gst_in?: string | null;
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 100, damping: 14 },
  },
};

// =====================================================
// COMMON HELPERS
// =====================================================

const isTruthy = (value: unknown) =>
  value === true || value === 1 || value === "1" || value === "true";

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDateOnly = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getUserName = (user: RegisteredUser) => {
  if (user.full_name?.trim()) return user.full_name.trim();
  if (user.email) return user.email.split("@")[0];
  return "Unknown User";
};

const getNameLines = (name: string): string[] => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  for (let index = 0; index < words.length; index += 2) {
    lines.push(words.slice(index, index + 2).join(" "));
  }
  return lines;
};

const getInitials = (user: RegisteredUser) => {
  const parts = getUserName(user).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getAccountLabel = (accountType: string) =>
  (accountType || "user")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const getRegisteredDate = (user: RegisteredUser) => {
  if (user.account_type === "distributor") {
    return user.registration_completed_at || user.created_at || null;
  }
  return user.created_at || user.registration_completed_at || null;
};

const getKycProfile = (
  user: RegisteredUser | null | undefined,
): KycProfileLike | null => {
  if (!user) return null;
  const userWithProfiles = user as UserWithExtras;
  return (
    userWithProfiles.business_profile ||
    userWithProfiles.distributor_profile ||
    null
  );
};

// Get BA ID from a registered user response (used only to highlight the row).
const getRegisteredUserBaId = (
  user: RegisteredUser | null | undefined,
): string => {
  if (!user) return "";

  const item = user as UserWithExtras;

  const values = [
    item.ba_id,
    item.business_profile?.ba_id,
    item.distributor_profile?.ba_id,
    (item as any).ignite_payout?.ba_id,
    (item as any).ignite_payout_summary?.ba_id,
  ];

  const value = values.find(
    (entry) =>
      entry !== null &&
      entry !== undefined &&
      String(entry).trim() !== "",
  );

  return value !== undefined ? String(value).trim() : "";
};

const getUserGstin = (user: RegisteredUser | null | undefined): string => {
  if (!user) return "N/A";
  const extras = user as UserWithExtras;
  const values = [
    extras.business_profile?.gst_in,
    extras.distributor_profile?.gst_in,
    getKycProfile(user)?.gst_in,
    extras.gst_in,
  ];
  const gstin = values.find(
    (value) => typeof value === "string" && value.trim().length > 0,
  );
  return typeof gstin === "string" ? gstin.trim().toUpperCase() : "N/A";
};

const getKycStatusUpdatedAt = (user: RegisteredUser): string | null => {
  const profile = getKycProfile(user);
  if (profile?.kyc_status_updated_at) return profile.kyc_status_updated_at;
  return (
    user as RegisteredUser & { kyc_status_updated_at?: string | null }
  ).kyc_status_updated_at ?? null;
};

const getEffectiveKycStatus = (user: RegisteredUser): string => {
  const profile = getKycProfile(user);
  return String(
    profile?.kyc_status ||
      user.distributor_status ||
      user.kyc_status ||
      "pending",
  ).toLowerCase();
};

const isWithdrawAllowed = (user: RegisteredUser | null): boolean => {
  if (!user) return true;
  const payout = user.ignite_payout ?? user.ignite_payout_summary;
  if (payout && typeof payout.allow_withdraw === "boolean") {
    return payout.allow_withdraw;
  }
  if (user.withdraw_hold === true || user.withdraw_hold === 1) return false;
  if (user.withdraw_hold === false || user.withdraw_hold === 0) return true;
  return true;
};

const getPayout = (user: RegisteredUser): any =>
  (user as any).ignite_payout ?? (user as any).ignite_payout_summary ?? null;

const formatCurrency = (value: unknown): string => {
  const numberValue = Number(value);
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(numberValue)
  ) {
    return "—";
  }
  return `₹${numberValue.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getMembershipLabel = (status?: string | null) => {
  if (!status) return "N/A";
  return String(status)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getMembershipClass = (status?: string | null) => {
  switch ((status || "").toLowerCase()) {
    case "active":
      return "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]";
    case "retail":
      return "border-[#F2C94C]/45 bg-[#FFF7D6] text-[#A16207]";
    default:
      return "border-[#D6E2F0] bg-[#F3F4F6] text-[#6B7280]";
  }
};

const getApplicationStatusLabel = (status?: string | null) => {
  if (!status) return "—";
  return String(status)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getRegistrationInfo = (user: RegisteredUser) => {
  if (user.account_type === "distributor") {
    return {
      step: Number(user.registration_step ?? 0) || 0,
      total: TOTAL_REGISTRATION_STEPS,
      status: getApplicationStatusLabel(
        getKycProfile(user)?.application_status,
      ),
    };
  }
  const active = isTruthy(user.is_active);
  return {
    step: active ? 1 : 0,
    total: 1,
    status: active ? "Completed" : "Pending",
  };
};

const getActiveStatusClass = (active: boolean) =>
  active
    ? "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]"
    : "border-[#D6E2F0] bg-[#F3F4F6] text-[#6B7280]";

const getDistributorStatusClass = (status: string) => {
  switch ((status || "").toLowerCase()) {
    case "active":
    case "verified":
    case "approved":
      return "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]";
    case "pending":
      return "border-[#F2C94C]/45 bg-[#FFF7D6] text-[#A16207]";
    case "rejected":
      return "border-[#C23B32]/25 bg-[#FCEEEE] text-[#C23B32]";
    default:
      return "border-[#D6E2F0] bg-[#F3F4F6] text-[#6B7280]";
  }
};

const getKycStatusClass = getDistributorStatusClass;

const getKycDisplayLabel = (status: string) => {
  const normalized = (status || "").toLowerCase();
  if (["active", "verified", "approved"].includes(normalized)) {
    return "Verified";
  }
  if (normalized === "pending") return "Pending";
  if (normalized === "rejected") return "Rejected";
  return status || "N/A";
};

const getFilterParams = (
  filter: UserFilter,
): Pick<RegisteredUsersParams, "filter"> | {} => {
  if (filter === "all") return {};
  return { filter };
};

// =====================================================
// API RESPONSE NORMALIZERS
// =====================================================

const extractUsers = (response: any): RegisteredUser[] => {
  const root = response?.data;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.users)) return root.users;
  if (Array.isArray(root?.registered_users)) return root.registered_users;
  if (root && typeof root === "object" && typeof root.id === "number") {
    return [root];
  }
  return [];
};

const extractPagination = (response: any): PaginationMeta | null => {
  const root = response?.data;
  return (
    response?.pagination ||
    response?.meta ||
    root?.pagination ||
    root?.meta ||
    (root?.current_page ? root : null) ||
    null
  );
};

const extractStats = (response: any): RegisteredUsersStats | null => {
  const root = response?.data;
  if (response?.stats) return response.stats;
  if (root?.stats) return root.stats;
  if (root?.statistics) return root.statistics;
  if (
    response?.total_users ||
    response?.active_users ||
    response?.inactive_users ||
    response?.distributors
  ) {
    return response as RegisteredUsersStats;
  }
  if (
    root?.total_users ||
    root?.active_users ||
    root?.inactive_users ||
    root?.distributors
  ) {
    return root as RegisteredUsersStats;
  }
  return null;
};

const getStatRawValue = (
  value: RegisteredUserStatValue,
): number | null => {
  const raw = value && typeof value === "object" ? value.value : value;
  if (raw === null || raw === undefined || raw === "") return null;
  const numberValue = Number(raw);
  return Number.isFinite(numberValue) ? numberValue : null;
};

const getStatLabel = (
  value: RegisteredUserStatValue,
  fallback: string,
): string => {
  if (
    value &&
    typeof value === "object" &&
    typeof value.label === "string" &&
    value.label.trim()
  ) {
    return value.label;
  }
  return fallback;
};

const getStatSub = (
  value: RegisteredUserStatValue,
  fallback: string,
): string => {
  if (
    value &&
    typeof value === "object" &&
    typeof value.sub === "string" &&
    value.sub.trim()
  ) {
    return value.sub;
  }
  return fallback;
};

// =====================================================
// CSV HELPERS
// =====================================================

const csvEscape = (value: unknown) => {
  if (value === null || value === undefined) return '""';
  return `"${String(value)
    .replace(/\r?\n|\r/g, " ")
    .replace(/"/g, '""')}"`;
};

const getCsvBoolean = (value?: boolean | number | null) =>
  isTruthy(value) ? "Yes" : "No";

const getDateStamp = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const getExportRows = (users: RegisteredUser[]) =>
  users.map((user, index) => {
    const profile = getKycProfile(user);
    const registeredDate = getRegisteredDate(user);
    const extras = user as UserWithExtras;
    const payout = getPayout(user);

    return {
      "S.No.": index + 1,
      "User ID": user.id ?? "",
      "Full Name": getUserName(user),
      Email: user.email ?? "",
      Phone: user.phone ?? "",
      Country: user.country ?? "",
      "Date of Birth": formatDateOnly(user.date_of_birth),
      "Account Type": getAccountLabel(user.account_type || ""),
      GSTIN: getUserGstin(user),
      "User Status": isTruthy(user.is_active) ? "Active" : "Inactive",
      "KYC Status": getKycDisplayLabel(getEffectiveKycStatus(user)),
      "Distributor Status": user.distributor_status || "",
      "Withdraw Allowed": isWithdrawAllowed(user) ? "Yes" : "No",
      "Membership Status": payout?.membership_status || "",
      "Cash Balance": payout?.cash_bal ?? "",
      "Distributor ID": user.distributor_id || "",
      "Sponsor ID": user.sponsor_id || "",
      "Placement Leg": user.placement_leg || "",
      "Preferred Placement BA ID": user.preferred_placement_ba_id || "",
      "Placement Tracking Centre": user.placement_tracking_centre || "",
      "Registration Step": user.registration_step ?? "",
      "Is Registered": getCsvBoolean(user.is_registered),
      "Phone Verified": getCsvBoolean(user.phone_verified),
      "Phone Verified At": formatDate(user.phone_verified_at),
      "Email Verified": user.email_verified_at ? "Yes" : "No",
      "Email Verified At": formatDate(user.email_verified_at),
      "KYC Status Updated At": formatDate(getKycStatusUpdatedAt(user)),
      "Registered Date": formatDateOnly(registeredDate),
      "Registration Completed At": formatDate(user.registration_completed_at),
      Terms: getCsvBoolean(user.terms_condition),
      "Terms Accepted": getCsvBoolean(user.accept_terms),
      Agreement: getCsvBoolean(user.accept_agreement),
      "Code of Conduct": getCsvBoolean(user.accept_code_of_conduct),
      "Location Consent": getCsvBoolean(user.location_consent_given),
      "Aadhaar Last 4": user.aadhaar_last4 || "",
      "Aadhaar Verified": getCsvBoolean(profile?.aadhaar_verified),
      "PAN Last 4": user.pan_last4 || "",
      "PAN Verified": getCsvBoolean(profile?.pan_verified),
      "Bank Account Last 4": user.account_last4 || "",
      "Bank Verified": getCsvBoolean(profile?.bank_verified),
      "Bank Name": profile?.bank_name || "",
      "Bank Holder Name": profile?.bank_holder_name || "",
      "KYC Account Type": profile?.account_type || "",
      "Entity Type": profile?.type_of_entity || "",
      "Company Name": profile?.company_name || "",
      "Application Status": profile?.application_status || "",
      "Registration Completed": getCsvBoolean(profile?.registration_completed),
      "Submitted At": formatDate(profile?.submitted_at),
      "Reviewed At": formatDate(profile?.reviewed_at),
      "Rejection Reason": profile?.rejection_reason || "",
      "Buyback Until": formatDate(extras.buyback_untill),
      Created: formatDate(user.created_at),
      Updated: formatDate(user.updated_at),
    };
  });

const downloadUsersCsv = (users: RegisteredUser[], filename: string) => {
  if (!users.length) {
    toast.error("No users available for CSV export.");
    return;
  }

  const rows = getExportRows(users);
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((row) =>
      headers
        .map((header) => csvEscape(row[header as keyof typeof row]))
        .join(","),
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
  toast.success(
    `${users.length} user${users.length === 1 ? "" : "s"} exported successfully.`,
  );
};

// =====================================================
// FLOATING MENU (PORTAL)
// =====================================================

interface FloatingMenuProps {
  anchorRef: React.RefObject<HTMLElement>;
  open: boolean;
  onClose: () => void;
  width: number;
  children: React.ReactNode;
}

const FloatingMenu: React.FC<FloatingMenuProps> = ({
  anchorRef,
  open,
  onClose,
  width,
  children,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }

    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      const menuHeight = menuRef.current?.offsetHeight ?? 120;
      const gap = 6;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp =
        spaceBelow < menuHeight + gap + 8 &&
        rect.top > menuHeight + gap + 8;
      const top = openUp
        ? rect.top - menuHeight - gap
        : rect.bottom + gap;
      const left = Math.max(
        8,
        Math.min(rect.right - width, window.innerWidth - width - 8),
      );
      setPosition({ top, left });
    };

    update();

    const onScroll = (event: Event) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        menuRef.current.contains(event.target)
      ) {
        return;
      }
      update();
    };

    window.addEventListener("resize", update);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, width, anchorRef]);

  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={menuRef}
      style={{
        position: "fixed",
        top: position?.top ?? 0,
        left: position?.left ?? 0,
        width,
        zIndex: DROPDOWN_Z_INDEX,
        visibility: position ? "visible" : "hidden",
      }}
      className="overflow-hidden rounded-xl border border-[#2D6FE8]/15 bg-white py-1 shadow-[0_18px_40px_-12px_rgba(30,58,138,0.35)]"
    >
      {children}
    </div>,
    document.body,
  );
};

// =====================================================
// STATUS DROPDOWNS
// =====================================================

interface UserStatusDropdownProps {
  userId: number;
  isActive: boolean;
  onStatusChange: (userId: number, newStatus: boolean) => void;
  isLoading: boolean;
  disabled?: boolean;
}

const UserStatusDropdown: React.FC<UserStatusDropdownProps> = ({
  userId,
  isActive,
  onStatusChange,
  isLoading,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const label = isActive ? "Active" : "Inactive";

  if (disabled) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${getActiveStatusClass(isActive)}`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isActive ? "bg-[#2D6FE8]" : "bg-[#9CA3AF]"
          }`}
        />
        {label}
      </span>
    );
  }

  const handleStatusChange = (nextStatus: boolean) => {
    if (isLoading || disabled) return;
    setIsOpen(false);
    if (nextStatus === isActive) return;
    onStatusChange(userId, nextStatus);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((previous) => !previous)}
        disabled={isLoading}
        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${getActiveStatusClass(isActive)} ${
          isLoading
            ? "cursor-not-allowed opacity-50"
            : "hover:border-[#2D6FE8]/40"
        }`}
      >
        {isLoading ? "Updating..." : label}
        {isLoading ? (
          <FiRefreshCw size={12} className="animate-spin" />
        ) : (
          <FiChevronDown
            size={14}
            className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        )}
      </button>

      <FloatingMenu
        anchorRef={buttonRef}
        open={isOpen}
        onClose={() => setIsOpen(false)}
        width={144}
      >
        {[
          { value: true, label: "Active", color: "text-[#2D6FE8]" },
          { value: false, label: "Inactive", color: "text-[#6B7280]" },
        ].map((option) => (
          <button
            key={String(option.value)}
            type="button"
            disabled={isLoading}
            onClick={() => handleStatusChange(option.value)}
            className={`w-full px-4 py-2 text-left text-xs font-bold transition hover:bg-[#F4F8FD] ${
              option.value === isActive
                ? "cursor-default bg-[#EAF3FF]"
                : ""
            } ${option.color}`}
          >
            {option.label}
          </button>
        ))}
      </FloatingMenu>
    </>
  );
};

interface DistributorStatusDropdownProps {
  userId: number;
  currentStatus: string;
  kycStatus: string;
  onStatusChange: (userId: number, newStatus: string) => void;
  isLoading: boolean;
  disabled?: boolean;
}

const DistributorStatusDropdown: React.FC<DistributorStatusDropdownProps> = ({
  userId,
  currentStatus,
  kycStatus,
  onStatusChange,
  isLoading,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const effectiveStatus = String(
    kycStatus || currentStatus || "pending",
  ).toLowerCase();
  const isPending = effectiveStatus === "pending";
  const isVerified = ["active", "verified", "approved"].includes(
    effectiveStatus,
  );
  const isRejected = effectiveStatus === "rejected";

  if (!isPending || disabled) {
    const label = isVerified
      ? "Verified"
      : isRejected
        ? "Rejected"
        : getKycDisplayLabel(effectiveStatus);

    const statusClass = isVerified
      ? "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]"
      : isRejected
        ? "border-[#C23B32]/25 bg-[#FCEEEE] text-[#C23B32]"
        : "border-[#F2C94C]/45 bg-[#FFF7D6] text-[#A16207]";

    return (
      <span
        className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusClass}`}
      >
        {label}
      </span>
    );
  }

  const options = [
    {
      value: "active",
      label: "Verify & Activate",
      color: "text-[#2D6FE8]",
    },
    {
      value: "rejected",
      label: "Reject",
      color: "text-[#C23B32]",
    },
  ];

  const handleStatusClick = (status: string) => {
    if (isLoading || disabled) return;
    setIsOpen(false);
    onStatusChange(userId, status);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((previous) => !previous)}
        disabled={isLoading || disabled}
        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${getDistributorStatusClass("pending")} ${
          isLoading || disabled
            ? "cursor-not-allowed opacity-50"
            : "hover:border-[#2D6FE8]/40"
        }`}
      >
        <span className="text-[#A16207]">
          {isLoading ? "Updating..." : "Pending"}
        </span>
        {isLoading ? (
          <FiRefreshCw size={12} className="animate-spin" />
        ) : (
          <FiChevronDown
            size={14}
            className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        )}
      </button>

      <FloatingMenu
        anchorRef={buttonRef}
        open={isOpen}
        onClose={() => setIsOpen(false)}
        width={176}
      >
        <div className="border-b border-[#2D6FE8]/10 px-3 py-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#111827]">
            KYC Pending
          </span>
        </div>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={isLoading || disabled}
            onClick={() => handleStatusClick(option.value)}
            className={`w-full px-4 py-2 text-left text-xs font-bold transition hover:bg-[#F4F8FD] disabled:cursor-not-allowed disabled:opacity-50 ${option.color}`}
          >
            {option.label}
          </button>
        ))}
      </FloatingMenu>
    </>
  );
};

// =====================================================
// WITHDRAW CONTROL
// =====================================================

interface WithdrawHoldControlProps {
  userId: number;
  withdrawAllowed: boolean;
  onHold: (userId: number) => Promise<void>;
  onRelease: (userId: number) => Promise<void>;
  isLoading: boolean;
  disabled?: boolean;
}

const WithdrawHoldControl: React.FC<WithdrawHoldControlProps> = ({
  userId,
  withdrawAllowed,
  onHold,
  onRelease,
  isLoading,
  disabled = false,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [action, setAction] = useState<"hold" | "release">("hold");
  const [submitting, setSubmitting] = useState(false);
  const busy = isLoading || submitting;
  const isOnHold = !withdrawAllowed;

  const openConfirm = () => {
    if (busy || disabled) return;
    setAction(withdrawAllowed ? "hold" : "release");
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      if (action === "hold") await onHold(userId);
      else await onRelease(userId);
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="rounded-2xl border border-[#DCE6F2] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl text-2xl font-bold ${
                isOnHold
                  ? "bg-[#FFF7D6] text-[#A16207]"
                  : "bg-[#EAF3FF] text-[#2D6FE8]"
              }`}
            >
              ₹
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#111827]">
                Withdraw Release / Hold
              </h3>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Control payout withdrawals for this distributor.
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide ${
              isOnHold
                ? "border-[#F2C94C]/45 bg-[#FFF7D6] text-[#A16207]"
                : "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnHold ? "bg-[#A16207]" : "bg-[#2D6FE8]"
              }`}
            />
            {isOnHold ? "On Hold" : "Released"}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#DCE6F2] bg-[#F8FBFF] px-4 py-3">
          <div className="flex items-center gap-2">
            {isOnHold ? (
              <FiLock size={14} className="text-[#A16207]" />
            ) : (
              <FiUnlock size={14} className="text-[#2D6FE8]" />
            )}
            <span className="text-xs font-semibold text-[#111827]">
              {isOnHold
                ? "Withdrawals are currently held"
                : "Withdrawals are currently released"}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!isOnHold}
            disabled={disabled || busy}
            onClick={openConfirm}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
              !isOnHold ? "bg-[#2D6FE8]" : "bg-[#D6E2F0]"
            } ${
              disabled || busy
                ? "cursor-not-allowed opacity-60"
                : "cursor-pointer"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                !isOnHold ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {busy && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#2D6FE8]">
            <FiRefreshCw size={12} className="animate-spin" />
            Updating withdrawal status…
          </p>
        )}
      </div>

      {confirmOpen && (
        <GlobalModal
          isOpen={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          closeOnOverlayClick={false}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl">
            <div className="h-1 w-full bg-gradient-to-r from-[#2D6FE8] via-[#5A95F6] to-[#5A95F6]" />
            <div className="flex items-start justify-between gap-4 border-b border-[#2D6FE8]/10 px-5 py-4">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl font-bold ${
                    action === "hold"
                      ? "bg-[#FFF7D6] text-[#A16207]"
                      : "bg-[#EAF3FF] text-[#2D6FE8]"
                  }`}
                >
                  ₹
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#6B7280]">
                    Confirm Action
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-[#111827]">
                    {action === "hold"
                      ? "Hold Withdrawals?"
                      : "Release Withdrawals?"}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2D6FE8]/15 bg-[#F4F8FD] text-[#111827]"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="px-5 py-5">
              <p className="text-sm text-[#111827]">
                {action === "hold"
                  ? "Are you sure you want to HOLD payout withdrawals for this distributor? Withdrawals will be paused until released."
                  : "Are you sure you want to RELEASE payout withdrawals for this distributor? Withdrawals will be enabled immediately."}
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#DCE6F2] bg-[#F8FBFF] px-5 py-4">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-[#2D6FE8]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#111827]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={submitting}
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:cursor-not-allowed disabled:opacity-60 ${
                  action === "hold"
                    ? "bg-gradient-to-r from-[#F2C94C] to-[#D4A017]"
                    : "bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8]"
                }`}
              >
                {submitting && (
                  <FiRefreshCw size={14} className="animate-spin" />
                )}
                {action === "hold"
                  ? "Yes, Hold Withdrawals"
                  : "Yes, Release Withdrawals"}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}
    </>
  );
};

// =====================================================
// STAT CARD / INFO ROW / COUNTDOWN
// =====================================================

interface StatCardProps {
  title: string;
  value: number | null;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
  tileClass?: string;
  tileIconClass?: string;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent,
  tileClass = "bg-[#EAF3FF]",
  tileIconClass = "text-[#111827]",
}) => (
  <motion.div
    variants={itemVariants}
    whileHover={{
      y: -4,
      boxShadow: "0 16px 30px -18px rgba(30,58,138,0.28)",
    }}
    className="relative min-h-[100px] overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white p-5 shadow-sm"
  >
    <div className={`absolute left-0 top-0 h-1 w-full ${accent}`} />
    <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full border border-[#2D6FE8]/10" />
    <div className="pointer-events-none absolute -right-3 -top-3 h-14 w-14 rounded-full border border-[#2D6FE8]/10" />
    <div className="relative z-10 flex items-start justify-between gap-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#111827]">
          {title}
        </p>
        <p className="mt-2 text-2xl font-semibold text-[#111827]">
          {value === null ? "0" : value.toLocaleString("en-IN")}
        </p>
        <p className="mt-1 text-xs text-[#111827]">{subtitle}</p>
      </div>
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-xl ${tileClass} ${tileIconClass}`}
      >
        {icon}
      </div>
    </div>
  </motion.div>
);

const InfoRow: React.FC<{ label: string; value: React.ReactNode }> = ({
  label,
  value,
}) => (
  <div className="flex items-start justify-between gap-4 border-b border-[#2D6FE8]/10 py-3 last:border-b-0">
    <span className="text-xs text-[#111827]">{label}</span>
    <span className="max-w-[62%] break-words text-right text-sm font-semibold text-[#111827]">
      {value}
    </span>
  </div>
);

const BuybackCountdown: React.FC<{ until: string }> = ({ until }) => {
  const targetTime = useMemo(() => {
    if (!until) return null;
    const timestamp = new Date(
      until.includes("T") ? until : until.replace(" ", "T"),
    ).getTime();
    return Number.isFinite(timestamp) ? timestamp : null;
  }, [until]);

  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    if (targetTime === null) return;
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [targetTime]);

  if (targetTime === null) return null;

  const remaining = Math.max(
    0,
    Math.floor((targetTime - currentTime) / 1000),
  );
  const expired = remaining <= 0;
  const items = [
    { label: "Days", value: Math.floor(remaining / 86400) },
    { label: "Hours", value: Math.floor((remaining % 86400) / 3600) },
    { label: "Minutes", value: Math.floor((remaining % 3600) / 60) },
    { label: "Seconds", value: remaining % 60 },
  ];

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-[#DCE6F2] bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-[#DCE6F2] bg-[#F8FBFF] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
            <FiClock size={16} />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#111827]">
              Buyback Countdown
            </h3>
            <p className="text-[10px] text-[#6B7280]">Time remaining</p>
          </div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-[9px] font-bold ${
            expired
              ? "border-[#C23B32]/20 bg-[#FCEEEE] text-[#C23B32]"
              : "border-[#2D6FE8]/20 bg-[#EAF3FF] text-[#2D6FE8]"
          }`}
        >
          {expired ? "EXPIRED" : "ACTIVE"}
        </span>
      </div>
      <div className="p-3">
        {expired ? (
          <p className="py-2 text-center text-sm font-bold text-[#C23B32]">
            Buyback Period Expired
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {items.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[#DCE6F2] bg-[#F4F8FD] px-1 py-2 text-center"
              >
                <p className="text-lg font-bold leading-tight tabular-nums text-[#2D6FE8] sm:text-xl">
                  {String(item.value).padStart(2, "0")}
                </p>
                <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-[#6B7280]">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[10px] text-[#6B7280]">
            <FiCalendar className="mr-1 inline" size={11} />
            Expires At
          </span>
          <span className="text-[10px] font-bold text-[#111827]">
            {formatDate(until)}
          </span>
        </div>
      </div>
    </div>
  );
};

// =====================================================
// USER DETAILS MODAL
// =====================================================

interface UserDetailModalProps {
  open: boolean;
  loading: boolean;
  user: RegisteredUser | null;
  onClose: () => void;
  onUserStatusChange?: (userId: number, newStatus: boolean) => void;
  onDistributorStatusChange?: (userId: number, newStatus: string) => void;
  isLoading?: boolean;
  isDistributorLoading?: boolean;
  canChangeUserStatus?: boolean;
  canChangeDistributorStatus?: boolean;
  onWithdrawHold?: (userId: number) => Promise<void>;
  onWithdrawRelease?: (userId: number) => Promise<void>;
  isWithdrawLoading?: boolean;
  canChangeWithdrawStatus?: boolean;
}

const UserDetailModal: React.FC<UserDetailModalProps> = ({
  open,
  loading,
  user,
  onClose,
  onUserStatusChange,
  onDistributorStatusChange,
  isLoading = false,
  isDistributorLoading = false,
  canChangeUserStatus = false,
  canChangeDistributorStatus = false,
  onWithdrawHold,
  onWithdrawRelease,
  isWithdrawLoading = false,
  canChangeWithdrawStatus = false,
}) => {
  if (!open) return null;

  const kycStatus = user ? getEffectiveKycStatus(user) : "";
  const profile = user ? getKycProfile(user) : null;
  const extras = user as UserWithExtras | null;
  const registeredDate = user ? getRegisteredDate(user) : null;
  const kycUpdatedAt = user ? getKycStatusUpdatedAt(user) : null;
  const gstin = getUserGstin(user);
  const beneficiaries = Array.isArray(extras?.beneficiaries)
    ? extras.beneficiaries
    : [];
  const withdrawAllowed = user ? isWithdrawAllowed(user) : true;
  const showWithdraw =
    user?.account_type === "distributor" &&
    onWithdrawHold &&
    onWithdrawRelease;
  const completeAadhaar =
    extras?.complete_aadhar_card || profile?.complete_aadhar_card;
  const completePan = extras?.complete_pan_card || profile?.complete_pan_card;
  const completeBank =
    extras?.complete_bank_account || profile?.complete_bank_account;

  const statusControl =
    user?.account_type === "distributor" &&
    onDistributorStatusChange &&
    canChangeDistributorStatus ? (
      <DistributorStatusDropdown
        userId={user.id}
        currentStatus={user.distributor_status || "pending"}
        kycStatus={kycStatus}
        onStatusChange={onDistributorStatusChange}
        isLoading={isDistributorLoading}
      />
    ) : (
      <span
        className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold ${getKycStatusClass(kycStatus)}`}
      >
        {getKycDisplayLabel(kycStatus)}
      </span>
    );

  return (
    <GlobalModal
      isOpen={open}
      onClose={onClose}
      closeOnOverlayClick={false}
    >
      <div className="w-full max-w-5xl overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-[#2D6FE8] via-[#5A95F6] to-[#5A95F6]" />
        <div className="flex items-start justify-between gap-4 border-b border-[#2D6FE8]/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-sm font-bold text-white">
              {user ? getInitials(user) : <FiUser size={19} />}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#111827]">
                User Management
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#111827]">
                {user ? getUserName(user) : "User Details"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close user details"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2D6FE8]/15 bg-[#F4F8FD] text-[#111827] transition hover:bg-[#EAF3FF]"
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="max-h-[calc(95vh-150px)] overflow-y-auto p-5 sm:p-6">
          {loading ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#111827]">
                <FiRefreshCw size={25} className="animate-spin" />
              </div>
              <p className="mt-4 text-sm font-bold text-[#111827]">
                Loading user details...
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Please wait while we fetch the complete profile.
              </p>
            </div>
          ) : !user ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#C23B32]">
                <FiAlertCircle size={25} />
              </div>
              <p className="mt-4 text-sm font-bold text-[#C23B32]">
                User details not found.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                    Account Type
                  </p>
                  <p className="mt-2 text-lg font-bold text-[#111827]">
                    {getAccountLabel(user.account_type)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                    User Status
                  </p>
                  <div className="mt-2">
                    {onUserStatusChange && canChangeUserStatus ? (
                      <UserStatusDropdown
                        userId={user.id}
                        isActive={isTruthy(user.is_active)}
                        onStatusChange={onUserStatusChange}
                        isLoading={isLoading}
                      />
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${getActiveStatusClass(isTruthy(user.is_active))}`}
                      >
                        {isTruthy(user.is_active) ? "Active" : "Inactive"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#2D6FE8]/20 bg-gradient-to-br from-[#F4F8FD] to-[#EAF3FF] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                    KYC Status
                  </p>
                  <div className="mt-2">{statusControl}</div>
                </div>
              </div>

              {user.account_type === "distributor" && extras?.buyback_untill && (
                <BuybackCountdown until={extras.buyback_untill} />
              )}

              {showWithdraw && (
                <div className="mt-5">
                  <WithdrawHoldControl
                    userId={user.id}
                    withdrawAllowed={withdrawAllowed}
                    onHold={onWithdrawHold!}
                    onRelease={onWithdrawRelease!}
                    isLoading={isWithdrawLoading}
                    disabled={!canChangeWithdrawStatus}
                  />
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                <section className="rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-5">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                      <FiUser size={17} />
                    </div>
                    <h3 className="text-sm font-bold text-[#111827]">
                      Personal Information
                    </h3>
                  </div>
                  <InfoRow label="Full Name" value={getUserName(user)} />
                  <InfoRow label="Email" value={user.email || "N/A"} />
                  <InfoRow label="Phone" value={user.phone || "N/A"} />
                  <InfoRow label="Country" value={user.country || "N/A"} />
                  <InfoRow
                    label="Date of Birth"
                    value={formatDateOnly(user.date_of_birth)}
                  />
                </section>

                <section className="rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-5">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                      <FiShield size={17} />
                    </div>
                    <h3 className="text-sm font-bold text-[#111827]">
                      Account Information
                    </h3>
                  </div>
                  <InfoRow
                    label="Registered"
                    value={isTruthy(user.is_registered) ? "Yes" : "No"}
                  />
                  <InfoRow
                    label="GSTIN"
                    value={
                      <span
                        className={
                          gstin === "N/A"
                            ? "text-[#6B7280]"
                            : "text-[#2D6FE8]"
                        }
                      >
                        {gstin}
                      </span>
                    }
                  />
                  <InfoRow
                    label="Registered Date"
                    value={formatDateOnly(registeredDate)}
                  />
                  <InfoRow
                    label="Created At"
                    value={formatDate(user.created_at)}
                  />
                  <InfoRow
                    label="Updated At"
                    value={formatDate(user.updated_at)}
                  />
                  <InfoRow
                    label="KYC Status Updated At"
                    value={formatDate(kycUpdatedAt)}
                  />
                </section>
              </div>

              <section className="mt-5 rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-5">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                    <FiCheckCircle size={17} />
                  </div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Verification
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    {
                      label: "Phone",
                      verified: isTruthy(user.phone_verified),
                      date: user.phone_verified_at,
                    },
                    {
                      label: "Email",
                      verified: Boolean(user.email_verified_at),
                      date: user.email_verified_at,
                    },
                    {
                      label: "Terms",
                      verified: isTruthy(user.terms_condition),
                      date: null,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#DCE6F2] bg-white p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[#111827]">
                          {item.label}
                        </span>
                        <span
                          className={`shrink-0 whitespace-nowrap text-[10px] font-bold ${
                            item.verified
                              ? "text-[#2D6FE8]"
                              : "text-[#C23B32]"
                          }`}
                        >
                          {item.label === "Terms"
                            ? item.verified
                              ? "Accepted"
                              : "Not Accepted"
                            : item.verified
                              ? "Verified"
                              : "Not Verified"}
                        </span>
                      </div>
                      {item.date && (
                        <p className="mt-2 text-[10px] text-[#6B7280]">
                          {formatDate(item.date)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {user.account_type === "distributor" && (
                <section className="mt-5 rounded-2xl border border-[#2D6FE8]/20 bg-gradient-to-br from-[#F8FBFF] to-[#F4F8FD] p-5">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                      <FiBriefcase size={17} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#111827]">
                        Distributor Information
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6B7280]">
                        Distributor registration and KYC information.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      {
                        label: "Distributor ID",
                        value: user.distributor_id || "Not Assigned",
                      },
                      {
                        label: "Sponsor ID",
                        value: user.sponsor_id || "Not Assigned",
                      },
                      {
                        label: "Registration",
                        value: `Step ${user.registration_step ?? "—"}`,
                      },
                      {
                        label: "KYC Status",
                        value: getKycDisplayLabel(kycStatus),
                      },
                      { label: "GSTIN", value: gstin },
                      {
                        label: "Preferred Placement BA ID",
                        value: user.preferred_placement_ba_id || "N/A",
                      },
                      {
                        label: "Placement Tracking Centre",
                        value: user.placement_tracking_centre || "N/A",
                      },
                      {
                        label: "Placement Leg",
                        value: user.placement_leg || "N/A",
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="min-w-0 rounded-xl border border-[#DCE6F2] bg-white p-4"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          {item.label}
                        </p>
                        <p className="mt-1.5 break-words text-sm font-bold text-[#111827]">
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {user.account_type === "distributor" && (
                <section className="mt-5 rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                        <FiUsers size={17} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#111827]">
                          Beneficiary Details
                        </h3>
                        <p className="mt-0.5 text-xs text-[#6B7280]">
                          Nominees added by this distributor.
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-[#2D6FE8]/20 bg-[#EAF3FF] px-2.5 py-1 text-[10px] font-bold text-[#2D6FE8]">
                      {beneficiaries.length}{" "}
                      {beneficiaries.length === 1
                        ? "Beneficiary"
                        : "Beneficiaries"}
                    </span>
                  </div>

                  {beneficiaries.length ? (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {beneficiaries.map((beneficiary, index) => (
                        <div
                          key={beneficiary.id ?? index}
                          className="rounded-xl border border-[#DCE6F2] bg-white p-4"
                        >
                          <div className="grid grid-cols-3 gap-3">
                            <div className="col-span-3 sm:col-span-1">
                              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                                Full Name
                              </p>
                              <p className="mt-1 break-words text-sm font-bold text-[#111827]">
                                {beneficiary.full_name?.trim() || "N/A"}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                                Age
                              </p>
                              <p className="mt-1 text-sm font-bold text-[#111827]">
                                {beneficiary.age ?? "N/A"}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                                Relation
                              </p>
                              <p className="mt-1 text-sm font-bold capitalize text-[#111827]">
                                {beneficiary.relationship?.trim() || "N/A"}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#DCE6F2] bg-white py-6 text-center">
                      <p className="text-xs font-semibold text-[#6B7280]">
                        No beneficiaries added.
                      </p>
                    </div>
                  )}
                </section>
              )}

              {profile && (
                <section className="mt-5 rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-5">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                      <FiCreditCard size={17} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#111827]">
                        KYC & Banking
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6B7280]">
                        Verification status and account information.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        label: "KYC Status",
                        value: getKycDisplayLabel(profile.kyc_status || kycStatus),
                      },
                      {
                        label: "KYC Status Updated At",
                        value: formatDate(kycUpdatedAt),
                      },
                      { label: "GSTIN", value: gstin },
                      {
                        label: "Aadhaar Number",
                        value:
                          completeAadhaar?.trim() ||
                          (user.aadhaar_last4
                            ? `XXXX${user.aadhaar_last4}`
                            : "Not Available"),
                        status: isTruthy(profile.aadhaar_verified),
                      },
                      {
                        label: "PAN Number",
                        value:
                          completePan?.trim() ||
                          (user.pan_last4
                            ? `XXXX${user.pan_last4}`
                            : "Not Available"),
                        status: isTruthy(profile.pan_verified),
                      },
                      {
                        label: "Bank Account Number",
                        value:
                          completeBank?.trim() ||
                          (user.account_last4
                            ? `XXXX${user.account_last4}`
                            : "Not Available"),
                        status: isTruthy(profile.bank_verified),
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-[#DCE6F2] bg-white p-4"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          {item.label}
                        </p>
                        <p className="mt-1 break-all text-sm font-bold text-[#111827]">
                          {item.value}
                        </p>
                        {typeof item.status === "boolean" && (
                          <p
                            className={`mt-1 text-[10px] font-bold ${
                              item.status
                                ? "text-[#2D6FE8]"
                                : "text-[#C23B32]"
                            }`}
                          >
                            {item.status ? "Verified" : "Not Verified"}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-[#DCE6F2] bg-white p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                        Bank Name
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#111827]">
                        {profile.bank_name || "N/A"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#DCE6F2] bg-white p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                        Account Holder
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#111827]">
                        {profile.bank_holder_name || "N/A"}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              <section className="mt-5 rounded-2xl border border-[#DCE6F2] bg-[#F4F8FD] p-5">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                    <FiCheckCircle size={17} />
                  </div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Registration Consents
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: "Terms", value: user.accept_terms },
                    { label: "Agreement", value: user.accept_agreement },
                    {
                      label: "Code of Conduct",
                      value: user.accept_code_of_conduct,
                    },
                    {
                      label: "Location Consent",
                      value: user.location_consent_given,
                    },
                  ].map((item) => {
                    const accepted = isTruthy(item.value);
                    return (
                      <div
                        key={item.label}
                        className="flex min-w-0 flex-col gap-2 rounded-xl border border-[#DCE6F2] bg-white p-3.5"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          {item.label}
                        </span>
                        <span
                          className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                            accepted
                              ? "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]"
                              : "border-[#C23B32]/20 bg-[#FCEEEE] text-[#C23B32]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              accepted ? "bg-[#2D6FE8]" : "bg-[#C23B32]"
                            }`}
                          />
                          {accepted ? "Accepted" : "Not Accepted"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-[#DCE6F2] bg-[#F8FBFF] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#2D6FE8]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] transition hover:bg-[#F4F8FD]"
          >
            Close
          </button>
        </div>
      </div>
    </GlobalModal>
  );
};

// =====================================================
// SMALL TABLE CELL PIECES
// =====================================================

const VerifiedTag: React.FC<{
  icon: React.ReactNode;
  label: string;
  ok: boolean;
}> = ({ icon, label, ok }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
      ok
        ? "border-[#2D6FE8]/20 bg-[#EAF3FF] text-[#2D6FE8]"
        : "border-[#D6E2F0] bg-[#F3F4F6] text-[#6B7280]"
    }`}
  >
    {icon}
    {label}
  </span>
);

const MiniLabelValue: React.FC<{
  label: string;
  value: React.ReactNode;
}> = ({ label, value }) => (
  <div className="flex items-baseline gap-1.5 text-[11px] leading-tight">
    <span className="shrink-0 font-medium text-[#6B7280]">{label}</span>
    <span className="min-w-0 truncate font-bold text-[#111827]">
      {value}
    </span>
  </div>
);

const RegistrationProgress: React.FC<{
  step?: number | null;
  total?: number;
  status?: string | null;
}> = ({ step, total = TOTAL_REGISTRATION_STEPS, status }) => {
  const safeStep = Math.max(0, Math.min(total, Number(step ?? 0) || 0));
  const percent = total ? (safeStep / total) * 100 : 0;
  const complete = safeStep >= total;

  return (
    <div className="w-[92px]">
      <div className="flex items-center justify-between text-[10px] font-bold text-[#111827]">
        <span>
          Step {safeStep}/{total}
        </span>
        {complete && <FiCheckCircle size={11} className="text-[#2D6FE8]" />}
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E5EDF8]">
        <div
          className={`h-full rounded-full ${
            complete ? "bg-[#2D6FE8]" : "bg-[#F2C94C]"
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-0.5 truncate text-[9px] font-semibold text-[#6B7280]">
        {status || "—"}
      </p>
    </div>
  );
};

// =====================================================
// USER MANAGEMENT PAGE
// =====================================================

// =====================================================
// EXPORT PROGRESS MODAL
// =====================================================

type ExportProgressState = {
  phase: "fetching" | "preparing" | "done";
  fetched: number;
  total: number;
  page: number;
  lastPage: number;
};

const ExportProgressModal: React.FC<{
  progress: ExportProgressState | null;
  label: string;
  onCancel: () => void;
}> = ({ progress, label, onCancel }) => {
  if (!progress) return null;

  const { phase, fetched, total, page, lastPage } = progress;
  const percent =
    phase !== "fetching"
      ? 100
      : total > 0
        ? Math.min(99, Math.round((fetched / total) * 100))
        : 0;

  const title =
    phase === "done"
      ? "Download Ready"
      : phase === "preparing"
        ? "Preparing CSV file..."
        : "Downloading Users...";

  return (
    <GlobalModal
      isOpen
      onClose={phase === "fetching" ? onCancel : () => undefined}
      closeOnOverlayClick={false}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-[#2D6FE8] via-[#5A95F6] to-[#5A95F6]" />

        <div className="flex items-center gap-3 border-b border-[#2D6FE8]/10 px-5 py-4">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              phase === "done"
                ? "bg-[#EAF3FF] text-[#2D6FE8]"
                : "bg-[#EAF3FF] text-[#2D6FE8]"
            }`}
          >
            {phase === "done" ? (
              <FiCheckCircle size={22} />
            ) : (
              <FiDownload size={22} className="animate-pulse" />
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#6B7280]">
              CSV Export · {label}
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#111827]">
              {title}
            </h2>
          </div>
        </div>

        <div className="px-5 py-5">
          <div className="flex items-end justify-between">
            <span className="text-sm font-semibold text-[#111827]">
              {phase === "fetching" && total > 0
                ? `${fetched.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} users`
                : phase === "fetching"
                  ? "Starting download..."
                  : `${fetched.toLocaleString("en-IN")} users`}
            </span>
            <span className="text-2xl font-bold tabular-nums text-[#2D6FE8]">
              {percent}%
            </span>
          </div>

          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#E5EDF8]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8] transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>

          <p className="mt-3 text-xs text-[#6B7280]">
            {phase === "fetching" && lastPage > 0
              ? `Fetching batch ${page} of ${lastPage}. Please keep this page open.`
              : phase === "preparing"
                ? "Building your CSV file..."
                : phase === "done"
                  ? "Your file has been downloaded."
                  : "Please keep this page open."}
          </p>
        </div>

        {phase === "fetching" && (
          <div className="flex justify-end border-t border-[#DCE6F2] bg-[#F8FBFF] px-5 py-4">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[#2D6FE8]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] transition hover:bg-[#F4F8FD]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </GlobalModal>
  );
};

const TABLE_COLUMNS: Array<{
  label: string;
  align: "left" | "center";
}> = [
  { label: "S.No.", align: "left" },
  { label: "User", align: "left" },
  { label: "Contact", align: "left" },
  { label: "Account Type", align: "center" },
  { label: "GSTIN", align: "center" },
  { label: "Registered", align: "left" },
  { label: "User Status", align: "center" },
  { label: "KYC Status", align: "center" },
  { label: "Network", align: "left" },
  { label: "Actions", align: "center" },
];

const UserManagement: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const {
    hasPermission,
    hasModuleAccess,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewUsers = useMemo(
    () =>
      isSuperAdmin ||
      hasModuleAccess("user") ||
      hasPermission("user.view"),
    [isSuperAdmin, hasModuleAccess, hasPermission],
  );

  const canCreateUser = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("user.create") ||
      hasPermission("admin_member.create"),
    [isSuperAdmin, hasPermission],
  );

  const canChangeUserStatus = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("user.change_status") ||
      hasPermission("user.active") ||
      hasPermission("user.inactive"),
    [isSuperAdmin, hasPermission],
  );

  const canChangeDistributorStatus = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("user.details") ||
      hasPermission("user.change_status") ||
      hasPermission("admin_member.edit"),
    [isSuperAdmin, hasPermission],
  );

  const canChangeWithdrawStatus = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("user.change_status") ||
      hasPermission("user.details") ||
      hasPermission("admin_member.edit"),
    [isSuperAdmin, hasPermission],
  );

  const canExport = useMemo(
    () => isSuperAdmin || hasModuleAccess("user"),
    [isSuperAdmin, hasModuleAccess],
  );

  // ===================================================
  // BA ID FROM URL
  // ===================================================

  const baIdFromUrl = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return (params.get("ba_id") || "").trim();
  }, [location.search]);

  // ===================================================
  // HEADER NAVIGATION DATA
  // ===================================================

  const kycUserName = location.state?.kycUserName as
    | string
    | undefined;

  const userFromHeader = location.state?.user as
    | RegisteredUser
    | undefined;

  const adminFromHeader = location.state?.admin as
    | RegisteredUser
    | undefined;

  const personFromHeader = userFromHeader || adminFromHeader;

  const stateBaId = String(
    location.state?.ba_id ||
      (userFromHeader as any)?.ba_id ||
      "",
  ).trim();

  // BA ID coming from the header (URL ?ba_id=... or navigation state).
  const requestedBaId = baIdFromUrl || stateBaId;

  const initialSearch = requestedBaId
    ? requestedBaId
    : kycUserName
      ? kycUserName.trim()
      : personFromHeader
        ? String(personFromHeader.id)
        : "";

  const deepLinkPending = useRef(
    Boolean(requestedBaId || kycUserName || personFromHeader),
  );

  // ===================================================
  // STATES
  // ===================================================

  const [logoUrl, setLogoUrl] = useState<string | null>(DEFAULT_LOGO_URL);
  const [logoLoading, setLogoLoading] = useState(true);

  const [users, setUsers] = useState<RegisteredUser[]>([]);
  const [initialUsersLoading, setInitialUsersLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportProgress, setExportProgress] =
    useState<ExportProgressState | null>(null);
  const exportCancelRef = useRef(false);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [pagination, setPagination] = useState<PaginationMeta | null>(null);

  const [serverStats, setServerStats] = useState<RegisteredUsersStats | null>(
    null,
  );

  const [overallTotal, setOverallTotal] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);

  const [activeFilter, setActiveFilter] = useState<UserFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState<RegisteredUser | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const [statusLoadingId, setStatusLoadingId] = useState<number | null>(null);
  const [distributorLoadingId, setDistributorLoadingId] =
    useState<number | null>(null);

  const [highlightedUserId, setHighlightedUserId] = useState<number | null>(
    null,
  );

  const [createModalOpen, setCreateModalOpen] = useState(false);

  const [withdrawLoadingId, setWithdrawLoadingId] = useState<number | null>(
    null,
  );

  // ===================================================
  // SYNC BA ID INTO SEARCH INPUT WHEN HEADER SENDS IT
  // The BA ID is simply put in the search box and used
  // as the normal `search` value for the API.
  // ===================================================

  useEffect(() => {
    if (!requestedBaId) return;

    deepLinkPending.current = true;

    setSearch(requestedBaId);
    setDebouncedSearch(requestedBaId);
    setCurrentPage(1);
    setActiveFilter("all");
    setHighlightedUserId(null);
  }, [requestedBaId]);

  // ===================================================
  // FETCH LOGO ONCE
  // ===================================================

  useEffect(() => {
    let cancelled = false;

    const fetchLogo = async () => {
      try {
        const response: any = await logoApi.getLogo();

        const candidates: unknown[] = [
          response?.data?.data?.logo,
          response?.data?.logo,
          response?.data?.data?.data?.logo,
          response?.data?.data?.logo_url,
          response?.data?.logo_url,
          response?.logo,
        ];

        const resolved = candidates.find(
          (value): value is string =>
            typeof value === "string" && /^https?:\/\//i.test(value.trim()),
        );

        if (!cancelled && resolved) setLogoUrl(resolved.trim());
      } catch (error) {
        console.error("Logo API error:", error);
      } finally {
        if (!cancelled) setLogoLoading(false);
      }
    };

    void fetchLogo();

    return () => {
      cancelled = true;
    };
  }, []);

  // ===================================================
  // SEARCH DEBOUNCE
  // ===================================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSearch = search.trim();

      setDebouncedSearch((previous) => {
        if (previous !== nextSearch) setCurrentPage(1);
        return nextSearch;
      });
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [search]);

  // ===================================================
  // VIEW USER DETAILS (ONLY WHEN VIEW BUTTON IS CLICKED)
  // ===================================================

  const handleView = async (id: number) => {
    try {
      setDetailOpen(true);
      setDetailLoading(true);
      setSelectedUser(null);

      const response = await userManagementApi.getUserById(id);

      if (response.data.success) {
        const raw = response.data.data;
        const detail = Array.isArray(raw) ? raw[0] || null : raw || null;

        setSelectedUser(detail as RegisteredUser | null);
      } else {
        toast.error(
          response.data.message || "Unable to fetch user details.",
        );
      }
    } catch (error: any) {
      console.error("View user error:", error);

      toast.error(
        error?.response?.data?.message || "Unable to fetch user details.",
      );
    } finally {
      setDetailLoading(false);
    }
  };

  // ===================================================
  // CLOSE DETAIL MODAL
  // ===================================================

  const handleCloseDetail = () => {
    setDetailOpen(false);
    setDetailLoading(false);
    setSelectedUser(null);
  };

  // ===================================================
  // FETCH REGISTERED USERS
  // SERVER-SIDE SEARCH, FILTERS AND PAGINATION
  // BA ID goes in the normal `search` param.
  // ===================================================

  useEffect(() => {
    if (permissionsLoading) return;

    if (!canViewUsers) {
      setLoading(false);
      setInitialUsersLoading(false);
      return;
    }

    let cancelled = false;

    const run = async () => {
      try {
        setLoading(true);

        const params: RegisteredUsersParams = {
          page: currentPage,
          per_page: ITEMS_PER_PAGE,
          filter: activeFilter === "all" ? undefined : activeFilter,
          search: debouncedSearch || undefined,
        };

        const response =
          await userManagementApi.getRegisteredUsers(params);

        if (cancelled) return;

        if (response.data.success) {
          const userData = extractUsers(response.data);
          const meta = extractPagination(response.data);
          const apiStats = extractStats(response.data);

          setUsers(userData);
          setPagination(meta);
          setServerStats(apiStats);

          if (activeFilter === "all" && !debouncedSearch) {
            setOverallTotal(
              meta?.total ??
                getStatRawValue(apiStats?.total_users) ??
                apiStats?.total ??
                null,
            );
          }

          // =========================================
          // HEADER SEARCH (NO POPUP, JUST SHOW RECORDS)
          // =========================================

          if (deepLinkPending.current) {
            deepLinkPending.current = false;

            // ---------------------------------------
            // BA ID SEARCH: only show records in table
            // ---------------------------------------

            if (requestedBaId) {
              const normalizedBaId = requestedBaId.trim().toLowerCase();

              const target = userData.find(
                (user) =>
                  getRegisteredUserBaId(user).toLowerCase() ===
                  normalizedBaId,
              );

              if (target) {
                // Only highlight the matching row. No popup.
                setHighlightedUserId(target.id);
              } else if (userData.length === 1) {
                setHighlightedUserId(userData[0].id);
              }

              if (userData.length === 0) {
                toast.error(`No user found for BA ID: ${requestedBaId}`);
              }

              return;
            }

            // ---------------------------------------
            // KYC NAME SEARCH
            // ---------------------------------------

            if (kycUserName) {
              const searchTerm = kycUserName.trim().toLowerCase();

              const target = userData.find(
                (item) =>
                  (item.full_name || "")
                    .toLowerCase()
                    .includes(searchTerm) ||
                  (item.email || "").toLowerCase().includes(searchTerm),
              );

              if (target) {
                setHighlightedUserId(target.id);
                void handleView(target.id);

                toast.success(
                  `Found KYC review for ${getUserName(target)}`,
                );
              } else {
                toast.error(`User not found: ${kycUserName}`);
              }

              return;
            }

            // ---------------------------------------
            // HEADER USER / ADMIN SEARCH
            // ---------------------------------------

            if (personFromHeader) {
              const target = userData.find(
                (item) => String(item.id) === String(personFromHeader.id),
              );

              if (target) {
                setHighlightedUserId(target.id);
                void handleView(target.id);
              } else {
                toast.error(`User not found: ${personFromHeader.id}`);
              }
            }
          }
        } else {
          toast.error(
            response.data.message || "Unable to fetch users.",
          );
        }
      } catch (error: any) {
        if (cancelled) return;

        console.error("Fetch users error:", error);

        toast.error(
          error?.response?.data?.message ||
            error?.message ||
            "Unable to fetch users.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
          setInitialUsersLoading(false);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
    // handleView is intentionally not a dependency.
    // Query dependencies control this request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    permissionsLoading,
    canViewUsers,
    currentPage,
    debouncedSearch,
    activeFilter,
    refreshKey,
    requestedBaId,
  ]);

  const pageLoading = permissionsLoading || logoLoading || initialUsersLoading;

  // ===================================================
  // STATS
  // ===================================================

  const stats = useMemo(() => {
    const totalRaw = serverStats?.total_users ?? serverStats?.total;
    const activeRaw = serverStats?.active_users ?? serverStats?.active;
    const inactiveRaw = serverStats?.inactive_users ?? serverStats?.inactive;
    const distributorRaw = serverStats?.distributors;
    const customerRaw =
      serverStats?.total_customers ?? serverStats?.customers;

    return {
      total:
        getStatRawValue(totalRaw) ??
        overallTotal ??
        (activeFilter === "all" && !debouncedSearch
          ? pagination?.total ?? null
          : null),

      active: getStatRawValue(activeRaw),
      inactive: getStatRawValue(inactiveRaw),
      distributors: getStatRawValue(distributorRaw),
      customers: getStatRawValue(customerRaw),

      totalTitle: getStatLabel(totalRaw, "Total Users"),
      totalSub: getStatSub(totalRaw, "All registered users"),

      activeTitle: getStatLabel(activeRaw, "Active Users"),
      activeSub: getStatSub(activeRaw, "Currently active"),

      inactiveTitle: getStatLabel(inactiveRaw, "Inactive Users"),
      inactiveSub: getStatSub(inactiveRaw, "Currently inactive"),

      distributorTitle: getStatLabel(distributorRaw, "Distributors"),
      distributorSub: getStatSub(distributorRaw, "Registered distributors"),

      customerTitle: getStatLabel(customerRaw, "Customers"),
      customerSub: getStatSub(customerRaw, "Total registered customers"),
    };
  }, [serverStats, overallTotal, activeFilter, debouncedSearch, pagination]);

  const getTabCount = (key: UserFilter): number | null => {
    if (activeFilter === key && !debouncedSearch && pagination) {
      return pagination.total;
    }

    switch (key) {
      case "all":
        return stats.total;
      case "customer":
        return stats.customers;
      case "distributor":
        return stats.distributors;
      case "active":
        return stats.active;
      case "inactive":
        return stats.inactive;
      default:
        return null;
    }
  };

  const getExportTabLabel = () =>
    ({
      customer: "customers",
      distributor: "distributors",
      active: "active",
      inactive: "inactive",
      all: "all",
    })[activeFilter];

  const getExportButtonLabel = () =>
    ({
      customer: "Download csv Customers",
      distributor: "Download csv Distributors",
      active: "Download csv Active",
      inactive: "Download csv Inactive",
      all: "Download csv All",
    })[activeFilter];

  // ===================================================
  // EXPORT ALL BACKEND PAGES
  // ===================================================

  const handleCancelExport = () => {
    if (exportCancelRef.current) return;

    exportCancelRef.current = true;

    // Stop the running API request immediately.
    exportAbortRef.current?.abort();

    // Close popup right away.
    setExportProgress(null);
    setExportLoading(false);

    toast("Export cancelled.");

    // Refresh the list after cancel.
    setRefreshKey((key) => key + 1);
  };

  const handleExportAll = async () => {
    if (exportLoading) return;

    const exportLabel = getExportTabLabel();
    const controller = new AbortController();

    exportCancelRef.current = false;
    exportAbortRef.current = controller;

    // Rejects as soon as cancel is pressed, so we never wait for the
    // current request to finish.
    const abortPromise = new Promise<never>((_, reject) => {
      controller.signal.addEventListener("abort", () =>
        reject(new Error("EXPORT_CANCELLED")),
      );
    });

    const isCancelled = () => exportCancelRef.current;

    try {
      setExportLoading(true);
      setExportProgress({
        phase: "fetching",
        fetched: 0,
        total: 0,
        page: 0,
        lastPage: 0,
      });

      const allUsers: RegisteredUser[] = [];
      let page = 1;
      let lastPage = 1;
      let total = 0;

      do {
        if (isCancelled()) return;

        const response: any = await Promise.race([
          userManagementApi.getRegisteredUsers({
            page,
            per_page: EXPORT_PER_PAGE,
            search: debouncedSearch || undefined,
            ...getFilterParams(activeFilter),
          }),
          abortPromise,
        ]);

        if (isCancelled()) return;

        if (!response.data.success) {
          throw new Error(
            response.data.message || "Unable to export users.",
          );
        }

        allUsers.push(...extractUsers(response.data));

        const meta = extractPagination(response.data);
        lastPage = meta?.last_page ?? 1;
        total = meta?.total ?? total;

        setExportProgress({
          phase: "fetching",
          fetched: allUsers.length,
          total: total || allUsers.length,
          page,
          lastPage,
        });

        page += 1;
      } while (page <= lastPage);

      if (isCancelled()) return;

      if (!allUsers.length) {
        toast.error(`No ${exportLabel} users available for CSV export.`);
        return;
      }

      setExportProgress({
        phase: "preparing",
        fetched: allUsers.length,
        total: allUsers.length,
        page: lastPage,
        lastPage,
      });

      // Let the UI paint the "preparing" state before the CSV is built.
      await new Promise((resolve) => window.setTimeout(resolve, 300));

      if (isCancelled()) return;

      downloadUsersCsv(
        allUsers,
        `registered-users-${exportLabel}-${getDateStamp()}.csv`,
      );

      setExportProgress({
        phase: "done",
        fetched: allUsers.length,
        total: allUsers.length,
        page: lastPage,
        lastPage,
      });

      await new Promise((resolve) => window.setTimeout(resolve, 900));
    } catch (error: any) {
      // Cancel is handled in handleCancelExport, so stay silent here.
      if (isCancelled() || error?.message === "EXPORT_CANCELLED") return;

      console.error("Export users error:", error);

      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to export users.",
      );
    } finally {
      if (!isCancelled()) {
        setExportLoading(false);
        setExportProgress(null);
      }
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null;
      }
    }
  };

  // ===================================================
  // BACKEND PAGINATION
  // ===================================================

  const totalItems = pagination?.total ?? users.length;
  const perPage = pagination?.per_page ?? ITEMS_PER_PAGE;
  const totalPages = Math.max(1, pagination?.last_page ?? 1);
  const startIndex = (currentPage - 1) * perPage;
  const paginatedUsers = users;

  const startEntry = totalItems === 0 ? 0 : startIndex + 1;

  const endEntry =
    totalItems === 0
      ? 0
      : Math.min(startIndex + users.length, totalItems);

  useEffect(() => {
    if (pagination && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages, pagination]);

  // ===================================================
  // FILTER / SEARCH / PAGINATION HANDLERS
  // ===================================================

  const handleFilter = (filter: UserFilter) => {
    if (filter === activeFilter) return;

    setActiveFilter(filter);
    setCurrentPage(1);
    setHighlightedUserId(null);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setHighlightedUserId(null);

    // When the user edits the search box manually, drop the
    // header BA ID from URL/state so it no longer controls the page.
    if (
      requestedBaId &&
      value.trim().toLowerCase() !== requestedBaId.trim().toLowerCase()
    ) {
      deepLinkPending.current = false;

      navigate("/UserManagement", {
        replace: true,
        state: null,
      });
    }
  };

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return;

    setCurrentPage(page);
    setHighlightedUserId(null);
  };

  // ===================================================
  // STATUS ACTIONS
  // ===================================================

  const handleToggleUserStatus = async (
    userId: number,
    nextStatus: boolean,
  ) => {
    if (statusLoadingId !== null) return;

    try {
      setStatusLoadingId(userId);

      const response = await userManagementApi.updateUserStatus(
        userId,
        nextStatus,
      );

      if (response.data?.success) {
        const updateUser = (item: RegisteredUser): RegisteredUser =>
          item.id === userId
            ? { ...item, is_active: nextStatus }
            : item;

        setUsers((previous) => previous.map(updateUser));

        setSelectedUser((current) =>
          current ? updateUser(current) : current,
        );

        toast.success(
          response.data.message ||
            `User ${nextStatus ? "activated" : "deactivated"} successfully.`,
        );
      } else {
        toast.error(
          response.data?.message || "Unable to update user status.",
        );
      }
    } catch (error: any) {
      console.error("User status API error:", error);

      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to update user status.",
      );
    } finally {
      setStatusLoadingId(null);
    }
  };

  const handleUpdateDistributorStatus = async (
    userId: number,
    newStatus: string,
  ) => {
    if (distributorLoadingId !== null) return;

    try {
      setDistributorLoadingId(userId);

      const payloadStatus =
        newStatus.toLowerCase() === "active"
          ? "verified"
          : newStatus.toLowerCase();

      const response = await userManagementApi.updateDistributorStatus(
        userId,
        payloadStatus,
      );

      if (response.data?.success) {
        const updateUser = (item: RegisteredUser): RegisteredUser => {
          if (item.id !== userId) return item;

          const extras = item as UserWithExtras;
          const business = extras.business_profile;
          const distributor = extras.distributor_profile;

          return {
            ...item,
            distributor_status: newStatus,
            kyc_status: payloadStatus,
            business_profile: business
              ? { ...business, kyc_status: payloadStatus }
              : item.business_profile,
            distributor_profile: distributor
              ? { ...distributor, kyc_status: payloadStatus }
              : item.distributor_profile,
          };
        };

        setUsers((previous) => previous.map(updateUser));

        setSelectedUser((current) =>
          current ? updateUser(current) : current,
        );

        toast.success(
          response.data.message ||
            (payloadStatus === "verified"
              ? "Distributor verified and activated successfully."
              : "Distributor rejected successfully."),
        );
      } else {
        toast.error(
          response.data?.message ||
            "Unable to update distributor status.",
        );
      }
    } catch (error: any) {
      console.error("Distributor KYC API error:", error);

      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to update distributor status.",
      );
    } finally {
      setDistributorLoadingId(null);
    }
  };

  // ===================================================
  // WITHDRAW HOLD
  // ===================================================

  const handleWithdrawHold = async (userId: number): Promise<void> => {
    try {
      setWithdrawLoadingId(userId);

      const today = new Date();

      const isoDate = `${today.getFullYear()}-${String(
        today.getMonth() + 1,
      ).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

      const response = await userManagementApi.holdDistributorWithdrawals(
        userId,
        { from_date: isoDate, to_date: isoDate },
      );

      if (response.data.success) {
        const update = (item: RegisteredUser): RegisteredUser =>
          item.id !== userId
            ? item
            : {
                ...item,
                withdraw_hold: true,
                ignite_payout: item.ignite_payout
                  ? { ...item.ignite_payout, allow_withdraw: false }
                  : item.ignite_payout,
                ignite_payout_summary: item.ignite_payout_summary
                  ? { ...item.ignite_payout_summary, allow_withdraw: false }
                  : item.ignite_payout_summary,
              };

        setUsers((previous) => previous.map(update));

        setSelectedUser((current) =>
          current ? update(current) : current,
        );

        toast.success(
          response.data.message || "Withdrawals held successfully.",
        );
      } else {
        toast.error(
          response.data.message || "Unable to hold withdrawals.",
        );
      }
    } catch (error: any) {
      console.error("Withdraw hold error:", error);

      toast.error(
        error?.response?.data?.message || "Unable to hold withdrawals.",
      );
    } finally {
      setWithdrawLoadingId(null);
    }
  };

  // ===================================================
  // WITHDRAW RELEASE
  // ===================================================

  const handleWithdrawRelease = async (userId: number): Promise<void> => {
    try {
      setWithdrawLoadingId(userId);

      const response =
        await userManagementApi.releaseDistributorWithdrawals(userId);

      if (response.data.success) {
        const update = (item: RegisteredUser): RegisteredUser =>
          item.id !== userId
            ? item
            : {
                ...item,
                withdraw_hold: false,
                ignite_payout: item.ignite_payout
                  ? { ...item.ignite_payout, allow_withdraw: true }
                  : item.ignite_payout,
                ignite_payout_summary: item.ignite_payout_summary
                  ? { ...item.ignite_payout_summary, allow_withdraw: true }
                  : item.ignite_payout_summary,
              };

        setUsers((previous) => previous.map(update));

        setSelectedUser((current) =>
          current ? update(current) : current,
        );

        toast.success(
          response.data.message || "Withdrawals released successfully.",
        );
      } else {
        toast.error(
          response.data.message || "Unable to release withdrawals.",
        );
      }
    } catch (error: any) {
      console.error("Withdraw release error:", error);

      toast.error(
        error?.response?.data?.message || "Unable to release withdrawals.",
      );
    } finally {
      setWithdrawLoadingId(null);
    }
  };

  // ===================================================
  // PAGINATION PAGE NUMBERS
  // ===================================================

  const paginationPages = useMemo<PageItem[]>(() => {
    if (totalPages <= 9) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pageSet = new Set<number>([
      1,
      2,
      3,
      totalPages - 1,
      totalPages,
    ]);

    [currentPage - 1, currentPage, currentPage + 1].forEach((page) => {
      if (page >= 1 && page <= totalPages) pageSet.add(page);
    });

    const sorted = Array.from(pageSet).sort((a, b) => a - b);
    const result: PageItem[] = [];

    sorted.forEach((page, index) => {
      if (index > 0 && page - sorted[index - 1] > 1) {
        result.push("ellipsis");
      }

      result.push(page);
    });

    return result;
  }, [currentPage, totalPages]);

  // ===================================================
  // PERMISSION STATES
  // ===================================================

  if (pageLoading) {
    return <PermissionLoadingState logoUrl={logoUrl} />;
  }

  if (!canViewUsers && !loading) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center bg-[#F4F8FD] p-4 font-poppins">
        <div className="max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#C23B32]">
            <FiAlertCircle size={26} />
          </div>
          <h2 className="text-lg font-bold text-[#111827]">Access Denied</h2>
          <p className="mt-2 text-sm text-[#6B7280]">
            You don't have permission to access this section.
          </p>
        </div>
      </div>
    );
  }

  const filterTabs: Array<{ key: UserFilter; label: string }> = [
    { key: "all", label: "All" },
    { key: "customer", label: "Customers" },
    { key: "distributor", label: "Distributors" },
    { key: "active", label: "Active" },
    { key: "inactive", label: "Inactive" },
  ];

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <>
      <motion.div
        className="min-h-screen bg-white p-4 font-poppins sm:p-5"
        initial="hidden"
        animate="visible"
        variants={containerVariants}
      >
        {/* HEADER */}
        <motion.div
          variants={itemVariants}
          className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-center"
        >
          <div>
            <div className="mb-1 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-[#2D6FE8]" />
              <div className="h-2 w-2 rounded-full bg-[#5A95F6]" />
              <div className="h-2 w-2 rounded-full bg-[#5A95F6]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#111827]">
                User Management
              </span>
            </div>

            <h1 className="text-[20px] font-medium tracking-tight text-[#111827] sm:text-[22px]">
              Registered Users
            </h1>

            <p className="mt-0.5 text-sm text-[#6B7280]">
              Manage customers, distributors, account status, and registration
              details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canExport && (
              <button
                type="button"
                onClick={handleExportAll}
                disabled={totalItems === 0 || exportLoading}
                title={`Download ${getExportTabLabel()} users`}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#2D6FE8]/20 bg-[#EAF3FF] px-4 text-sm font-bold text-[#111827] shadow-sm transition hover:bg-[#DFECFF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exportLoading ? (
                  <FiRefreshCw size={16} className="animate-spin" />
                ) : (
                  <FiDownload size={16} />
                )}

                {exportLoading ? "Exporting..." : getExportButtonLabel()}
              </button>
            )}

            {canCreateUser && (
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8] px-5 text-sm font-bold text-white shadow-md shadow-[#2D6FE8]/20 transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <FiBriefcase size={16} />
                Create Distributor
              </button>
            )}

            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              disabled={loading}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#2D6FE8]/20 bg-white px-4 text-sm font-bold text-[#111827] shadow-sm transition hover:bg-[#F4F8FD] disabled:opacity-50"
            >
              <FiRefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </motion.div>

        {/* STATS */}
        <motion.div
          variants={containerVariants}
          className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
        >
          <StatCard
            title={stats.totalTitle}
            value={stats.total}
            subtitle={stats.totalSub}
            icon={<FiUsers size={21} />}
            accent="bg-gradient-to-r from-[#3B82F6] via-[#2563EB] to-[#1E3A8A]"
            tileClass="bg-[#EAF1FF]"
            tileIconClass="text-[#1E3A8A]"
          />

          <StatCard
            title={stats.activeTitle}
            value={stats.active}
            subtitle={stats.activeSub}
            icon={<FiUserCheck size={21} />}
            accent="bg-gradient-to-r from-[#FDE047] to-[#FACC15]"
            tileClass="bg-[#FEF9C3]"
            tileIconClass="text-[#1E293B]"
          />

          <StatCard
            title={stats.inactiveTitle}
            value={stats.inactive}
            subtitle={stats.inactiveSub}
            icon={<FiUserX size={21} />}
            accent="bg-gradient-to-r from-[#8C97B2] to-[#4A5778]"
            tileClass="bg-[#F3F6FB]"
            tileIconClass="text-[#4A5778]"
          />

          <StatCard
            title={stats.distributorTitle}
            value={stats.distributors}
            subtitle={stats.distributorSub}
            icon={<FiBriefcase size={21} />}
            accent="bg-gradient-to-r from-[#60A5FA] to-[#2563EB]"
            tileClass="bg-[#DBEAFE]"
            tileIconClass="text-[#1E40AF]"
          />

          <StatCard
            title={stats.customerTitle}
            value={stats.customers}
            subtitle={stats.customerSub}
            icon={<FiUser size={21} />}
            accent="bg-gradient-to-r from-[#34D399] to-[#059669]"
            tileClass="bg-[#D1FAE5]"
            tileIconClass="text-[#047857]"
          />
        </motion.div>

        {/* MAIN CARD */}
        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden rounded-[18px] border border-[#DCE6F2] bg-white shadow-[0_10px_35px_-24px_rgba(42,65,104,0.35)]"
        >
          {/* TOOLBAR */}
          <div className="border-b border-[#DCE6F2] bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full rounded-2xl lg:w-[480px] lg:shrink-0">
                <FiSearch
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 rounded-2xl text-[#6B7280]"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(event) => handleSearch(event.target.value)}
                  placeholder="Search name, email, phone, GSTIN, ID..."
                  className="h-11 w-full rounded-xl border border-[#D6E2F0] bg-[#F4F8FD] pl-10 pr-9 text-sm text-[#111827] outline-none transition placeholder:text-[#9CA3AF] focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#2D6FE8]/15"
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => handleSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-2xl text-[#6B7280] hover:text-[#111827]"
                  >
                    <FiX size={16} />
                  </button>
                )}
              </div>

              <div className="flex w-full items-center justify-start gap-1 overflow-x-auto rounded-xl border border-[#DCE6F2] bg-[#F2F7FC] p-2 lg:w-auto lg:justify-end">
                {filterTabs.map((tab) => {
                  const active = activeFilter === tab.key;
                  const count = getTabCount(tab.key);

                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => handleFilter(tab.key)}
                      className={`flex shrink-0 items-center gap-2 rounded-md px-3.5 py-2 text-xs font-bold transition-all ${
                        active
                          ? "bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8] text-white shadow-md shadow-[#2D6FE8]/20"
                          : "text-[#111827] hover:bg-white"
                      }`}
                    >
                      <span>{tab.label}</span>

                      <span
                        className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[#EAF3FF] text-[#111827]"
                        }`}
                      >
                        {count === null ? "0" : count.toLocaleString("en-IN")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {search.trim() !== debouncedSearch && (
              <p className="mt-2 text-[10px] text-[#6B7280]">
                Searching…
              </p>
            )}

            {requestedBaId &&
              search.trim().toLowerCase() ===
                requestedBaId.trim().toLowerCase() && (
                <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-[#2D6FE8]">
                  <FiGitBranch size={12} />
                  Showing results for BA ID: {requestedBaId}
                </div>
              )}
          </div>

          {/* DESKTOP TABLE */}
          <div className="hidden overflow-x-auto rounded-2xl lg:block">
            <table className="w-full min-w-[1220px] rounded-2xl border-collapse">
              <thead>
                <tr className="rounded-2xl bg-[#4F8FF7] shadow-sm">
                  {TABLE_COLUMNS.map((column) => (
                    <th
                      key={column.label}
                      className={`whitespace-nowrap px-2 py-3.5 text-[10px] font-semibold uppercase tracking-wider text-white ${
                        column.align === "center"
                          ? "text-center"
                          : "text-left"
                      }`}
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {initialUsersLoading || loading ? (
                  <tr>
                    <td
                      colSpan={TABLE_COLUMNS.length}
                      className="px-3 py-16 text-center"
                    >
                      <div className="flex flex-col items-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                          <FiRefreshCw size={22} className="animate-spin" />
                        </div>
                        <p className="mt-4 text-sm font-bold text-[#111827]">
                          Loading users...
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : paginatedUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={TABLE_COLUMNS.length}
                      className="px-3 py-16 text-center"
                    >
                      <div className="flex flex-col items-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F8FD] text-[#6B7280]">
                          <FiUsers size={24} />
                        </div>

                        <p className="mt-4 text-sm font-bold text-[#111827]">
                          No users found
                        </p>

                        <p className="mt-1 text-xs text-[#6B7280]">
                          Try another search or filter.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((user, index) => {
                    const distributor = user.account_type === "distributor";
                    const kyc = getEffectiveKycStatus(user);
                    const registered = getRegisteredDate(user);
                    const kycUpdated = getKycStatusUpdatedAt(user);
                    const gstin = getUserGstin(user);
                    const profile = getKycProfile(user);

                    const hasNetwork = Boolean(
                      user.sponsor_id ||
                        user.placement_leg ||
                        user.preferred_placement_ba_id,
                    );

                    const registration = getRegistrationInfo(user);

                    return (
                      <tr
                        key={user.id}
                        className={`border-b border-[#2D6FE8]/10 align-middle text-[11px] transition-all duration-300 ${
                          highlightedUserId === user.id
                            ? "border-l-4 border-l-[#2D6FE8] bg-[#EAF3FF]/70 shadow-inner"
                            : "bg-white hover:bg-[#F4F8FD]"
                        }`}
                      >
                        <td className="px-2 py-2.5">
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F4F8FD] text-[10px] font-medium text-[#111827]">
                            {startIndex + index + 1}
                          </span>
                        </td>

                        <td className="px-2 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-[10px] font-bold text-white">
                              {user.profile_picture ? (
                                <img
                                  src={user.profile_picture}
                                  alt={getUserName(user)}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                getInitials(user)
                              )}
                            </div>

                            <div className="min-w-0 max-w-[130px]">
                              <p className="whitespace-normal break-words text-xs font-semibold leading-tight text-[#111827]">
                                {getNameLines(getUserName(user)).map(
                                  (line, lineIndex) => (
                                    <span key={lineIndex} className="block">
                                      {line}
                                    </span>
                                  ),
                                )}
                              </p>

                              <p className="mt-0.5 text-[9px] font-semibold text-[#6B7280]">
                                ID #{user.id}

                                {user.distributor_id && (
                                  <span className="ml-1 text-[#2D6FE8]">
                                    {user.distributor_id}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-2 py-2.5">
                          <div className="max-w-[190px]">
                            <p
                              className="truncate text-[11px] font-semibold text-[#111827]"
                              title={user.email || ""}
                            >
                              {user.email}
                            </p>

                            <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                              {user.phone || "No phone"}
                            </p>

                            <div className="mt-1 flex flex-wrap gap-1">
                              <VerifiedTag
                                icon={<FiPhone size={9} />}
                                label="Phone"
                                ok={isTruthy(user.phone_verified)}
                              />

                              <VerifiedTag
                                icon={<FiMail size={9} />}
                                label="Email"
                                ok={Boolean(user.email_verified_at)}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-2 py-2.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-bold ${
                              distributor
                                ? "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#111827]"
                                : "border-[#D6E2F0] bg-[#F2F6FA] text-[#111827]"
                            }`}
                          >
                            {distributor ? (
                              <FiBriefcase size={10} />
                            ) : (
                              <FiUser size={10} />
                            )}

                            {getAccountLabel(user.account_type)}
                          </span>
                        </td>

                        <td className="px-2 py-2.5 text-center">
                          <span
                            title={gstin}
                            className={`inline-flex max-w-[110px] items-center justify-center truncate rounded-md border px-2 py-1 text-[9px] font-bold ${
                              gstin === "N/A"
                                ? "border-[#D6E2F0] bg-[#F3F4F6] text-[#6B7280]"
                                : "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]"
                            }`}
                          >
                            {gstin}
                          </span>
                        </td>

                        <td className="px-2 py-2.5">
                          <div className="flex flex-col gap-1.5">
                            <RegistrationProgress
                              step={registration.step}
                              total={registration.total}
                              status={registration.status}
                            />

                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5">
                                <FiCalendar
                                  size={10}
                                  className="text-[#6B7280]"
                                />

                                <span className="whitespace-nowrap text-[10px] font-semibold text-[#111827]">
                                  {formatDateOnly(registered)}
                                </span>
                              </div>

                              {distributor && (
                                <div className="flex items-center gap-1.5">
                                  <FiShield
                                    size={10}
                                    className="text-[#2D6FE8]"
                                  />

                                  <span className="whitespace-nowrap text-[10px] font-semibold text-[#2D6FE8]">
                                    KYC: {formatDateOnly(kycUpdated)}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-2 py-2.5 text-center">
                          <div className="flex justify-center">
                            <UserStatusDropdown
                              userId={user.id}
                              isActive={isTruthy(user.is_active)}
                              onStatusChange={handleToggleUserStatus}
                              isLoading={statusLoadingId === user.id}
                              disabled={!canChangeUserStatus}
                            />
                          </div>
                        </td>

                        <td className="px-2 py-2.5 text-center">
                          {distributor ? (
                            <div className="flex flex-col items-center gap-1">
                              <DistributorStatusDropdown
                                userId={user.id}
                                currentStatus={user.distributor_status || "pending"}
                                kycStatus={kyc}
                                onStatusChange={handleUpdateDistributorStatus}
                                isLoading={distributorLoadingId === user.id}
                                disabled={!canChangeDistributorStatus}
                              />

                              {profile?.bank_name && (
                                <span
                                  className="max-w-[110px] truncate text-[9px] font-semibold text-[#6B7280]"
                                  title={profile.bank_name}
                                >
                                  {profile.bank_name}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#D6E2F0] bg-[#F3F4F6] px-2 py-1 text-[9px] font-bold text-[#6B7280]">
                              <FiCheckCircle size={10} />
                              KYC not required
                            </span>
                          )}
                        </td>

                        <td className="px-2 py-2.5">
                          {hasNetwork ? (
                            <div className="flex max-w-[150px] flex-col gap-0.5">
                              <MiniLabelValue
                                label="Sponsor"
                                value={user.sponsor_id || "—"}
                              />

                              <MiniLabelValue
                                label="Pref. BA"
                                value={user.preferred_placement_ba_id || "—"}
                              />

                              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                {user.placement_leg && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[#2D6FE8]/20 bg-[#EAF3FF] px-1.5 py-0.5 text-[9px] font-bold capitalize text-[#2D6FE8]">
                                    <FiGitBranch size={9} />
                                    {user.placement_leg}
                                  </span>
                                )}

                                {user.placement_tracking_centre && (
                                  <span className="rounded-md border border-[#D6E2F0] bg-[#F3F4F6] px-1.5 py-0.5 text-[9px] font-bold text-[#6B7280]">
                                    TC {user.placement_tracking_centre}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex rounded-md border border-[#D6E2F0] bg-[#F3F4F6] px-2 py-1 text-[9px] font-bold text-[#6B7280]">
                              N/A
                            </span>
                          )}
                        </td>

                        <td className="px-2 py-2.5">
                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={() => void handleView(user.id)}
                              title="View User Details"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2D6FE8]/20 bg-[#F4F8FD] text-[#111827] transition hover:border-[#2D6FE8] hover:bg-[#2D6FE8] hover:text-white"
                            >
                              <FiEye size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* MOBILE LIST */}
          <div className="block lg:hidden">
            {initialUsersLoading || loading ? (
              <div className="flex flex-col items-center px-5 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                  <FiRefreshCw size={24} className="animate-spin" />
                </div>

                <p className="mt-4 text-sm font-bold text-[#111827]">
                  Loading users...
                </p>
              </div>
            ) : paginatedUsers.length > 0 ? (
              paginatedUsers.map((user, index) => {
                const distributor = user.account_type === "distributor";
                const kyc = getEffectiveKycStatus(user);
                const registered = getRegisteredDate(user);
                const kycUpdated = getKycStatusUpdatedAt(user);
                const gstin = getUserGstin(user);

                return (
                  <div
                    key={user.id}
                    className={`border-b border-[#2D6FE8]/10 p-4 transition-all duration-300 ${
                      highlightedUserId === user.id
                        ? "border-l-4 border-l-[#2D6FE8] bg-[#EAF3FF]/70"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-xs font-bold text-white">
                          {user.profile_picture ? (
                            <img
                              src={user.profile_picture}
                              alt={getUserName(user)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(user)
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="whitespace-normal break-words text-sm font-bold leading-snug text-[#111827]">
                            {getNameLines(getUserName(user)).map(
                              (line, lineIndex) => (
                                <span key={lineIndex} className="block">
                                  {line}
                                </span>
                              ),
                            )}
                          </p>

                          <p className="mt-1 truncate text-xs text-[#6B7280]">
                            {user.email}
                          </p>

                          <p className="truncate text-xs text-[#6B7280]">
                            {user.phone || "No phone"}
                          </p>
                        </div>
                      </div>

                      <span className="text-[10px] font-bold text-[#6B7280]">
                        #{startIndex + index + 1}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <VerifiedTag
                        icon={<FiPhone size={9} />}
                        label="Phone"
                        ok={isTruthy(user.phone_verified)}
                      />

                      <VerifiedTag
                        icon={<FiMail size={9} />}
                        label="Email"
                        ok={Boolean(user.email_verified_at)}
                      />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          Type
                        </p>

                        <p className="mt-1 text-xs font-bold capitalize text-[#111827]">
                          {user.account_type}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          Registered
                        </p>

                        <p className="mt-1 truncate text-xs font-bold text-[#111827]">
                          {formatDateOnly(registered)}
                        </p>
                      </div>

                      {user.distributor_id && (
                        <div className="rounded-xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                            Distributor ID
                          </p>

                          <p className="mt-1 break-all text-xs font-bold text-[#2D6FE8]">
                            {user.distributor_id}
                          </p>
                        </div>
                      )}

                      {user.sponsor_id && (
                        <div className="rounded-xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                            Sponsor ID
                          </p>

                          <p className="mt-1 break-all text-xs font-bold text-[#111827]">
                            {user.sponsor_id}
                          </p>
                        </div>
                      )}

                      <div className="col-span-2 rounded-xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          Registration
                        </p>

                        <div className="mt-1.5">
                          <RegistrationProgress {...getRegistrationInfo(user)} />
                        </div>
                      </div>

                      <div className="col-span-2 rounded-xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          GSTIN
                        </p>

                        <p
                          className={`mt-1 break-all text-xs font-bold ${
                            gstin === "N/A"
                              ? "text-[#6B7280]"
                              : "text-[#2D6FE8]"
                          }`}
                        >
                          {gstin}
                        </p>
                      </div>

                      <div className="col-span-2 rounded-xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                          KYC Status Updated At
                        </p>

                        <p className="mt-1 truncate text-xs font-bold text-[#2D6FE8]">
                          {formatDateOnly(kycUpdated)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <UserStatusDropdown
                        userId={user.id}
                        isActive={isTruthy(user.is_active)}
                        onStatusChange={handleToggleUserStatus}
                        isLoading={statusLoadingId === user.id}
                        disabled={!canChangeUserStatus}
                      />

                      {distributor ? (
                        <DistributorStatusDropdown
                          userId={user.id}
                          currentStatus={user.distributor_status || "pending"}
                          kycStatus={kyc}
                          onStatusChange={handleUpdateDistributorStatus}
                          isLoading={distributorLoadingId === user.id}
                          disabled={!canChangeDistributorStatus}
                        />
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#D6E2F0] bg-[#F3F4F6] px-2.5 py-1 text-[10px] font-bold text-[#6B7280]">
                          <FiCheckCircle size={11} />
                          KYC not required
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleView(user.id)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#2D6FE8]/20 bg-[#F4F8FD] px-4 py-2.5 text-xs font-bold text-[#111827]"
                      >
                        <FiEye size={14} />
                        View
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center px-5 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F8FD] text-[#6B7280]">
                  <FiUsers size={24} />
                </div>

                <p className="mt-4 text-sm font-bold text-[#111827]">
                  No users found
                </p>

                <p className="mt-1 text-xs text-[#6B7280]">
                  Try another search or filter.
                </p>
              </div>
            )}
          </div>

          {/* PAGINATION */}
          {!pageLoading && totalItems > 0 && (
            <div className="border-t border-[#DCE6F2] bg-[#F8FBFF] px-4 py-4 sm:px-5">
              <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
                <p className="text-xs text-[#111827]">
                  Showing <span className="font-bold">{startEntry}</span> to{" "}
                  <span className="font-bold">{endEntry}</span> of{" "}
                  <span className="font-bold">
                    {totalItems.toLocaleString("en-IN")}
                  </span>{" "}
                  entries
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1 || loading}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2D6FE8]/15 bg-white text-[#111827] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <FiChevronLeft size={17} />
                  </button>

                  {paginationPages.map((page, index) =>
                    page === "ellipsis" ? (
                      <span
                        key={`ellipsis-${index}`}
                        className="flex h-9 min-w-9 items-center justify-center px-1 text-xs font-bold text-[#6B7280]"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={page}
                        type="button"
                        onClick={() => handlePageChange(page)}
                        disabled={loading}
                        className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-xs font-bold disabled:cursor-not-allowed ${
                          currentPage === page
                            ? "bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-white shadow-md shadow-[#2D6FE8]/20"
                            : "text-[#111827] hover:bg-[#F4F8FD]"
                        }`}
                      >
                        {page}
                      </button>
                    ),
                  )}

                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages || loading}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2D6FE8]/15 bg-white text-[#111827] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <FiChevronRight size={17} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>

      {/* EXPORT PROGRESS MODAL */}
      <ExportProgressModal
        progress={exportProgress}
        label={getExportTabLabel()}
        onCancel={handleCancelExport}
      />

      {/* USER DETAILS MODAL */}
      <UserDetailModal
        open={detailOpen}
        loading={detailLoading}
        user={selectedUser}
        onClose={handleCloseDetail}
        onUserStatusChange={handleToggleUserStatus}
        onDistributorStatusChange={handleUpdateDistributorStatus}
        isLoading={statusLoadingId !== null}
        isDistributorLoading={distributorLoadingId !== null}
        canChangeUserStatus={canChangeUserStatus}
        canChangeDistributorStatus={canChangeDistributorStatus}
        onWithdrawHold={handleWithdrawHold}
        onWithdrawRelease={handleWithdrawRelease}
        isWithdrawLoading={withdrawLoadingId !== null}
        canChangeWithdrawStatus={canChangeWithdrawStatus}
      />

      {/* CREATE DISTRIBUTOR MODAL */}
      {canCreateUser && (
        <CreateDistributorModal
          open={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          onSuccess={() => setRefreshKey((key) => key + 1)}
        />
      )}
    </>
  );
};

export default UserManagement;