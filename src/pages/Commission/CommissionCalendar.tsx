
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  FiCalendar,
  FiRefreshCw,
  FiSearch,
  FiAlertCircle,
  FiLayers,
  FiDownload,
  FiChevronDown,
  FiTrendingUp,
  FiCheck,
  FiFileText,
  FiX,
  FiFilter,
  FiClock,
} from "react-icons/fi";

import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";

import commissionApi, {
  type CommissionCalendarResponse,
  type CommissionExportRow,
} from "../../api/endpoints/commissionApi";

import logoApi from "../../api/endpoints/logoApi";
import { usePermissions } from "../../pages/permissions/usePermissions";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

/* =====================================================
   CONSTANTS
===================================================== */

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

const THEME = {
  primary: "#2D6FE8",
  primaryDark: "#1E40AF",
  primarySoft: "#EAF3FF",
  border: "#DCE6F2",
  background: "#F4F8FD",
  text: "#111827",
  muted: "#6B7280",
  green: "#15803D",
  greenSoft: "#DCFCE7",
  red: "#C23B32",
  redSoft: "#FEE2E2",
};

const VIEW_PERMISSION_KEYS = [
  "finance.commission-export",
  "finance.commission_export",
  "finance.commissionExport",
  "finance.commission-export.view",
];

const EXPORT_PERMISSION_KEYS = [
  "finance.commission-export",
  "finance.commission_export",
  "finance.commissionExport",
];

/* =====================================================
   TYPES
===================================================== */

interface CommissionWeekOption {
  week_no: number;
  start_date: string;
  end_date: string;
  label: string;
  is_current?: boolean;
}

interface AppliedCommissionFilters {
  year: number;
  week: number | null;
  fromDate: string;
  toDate: string;
}

type CommissionResponse = CommissionCalendarResponse & {
  purchase_not?: CommissionExportRow[] | null;
  periods?: Array<{ label?: string | null }>;
};

/* =====================================================
   ANIMATIONS
===================================================== */

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.035 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.25,
      ease: "easeOut" as const,
    },
  },
};

/* =====================================================
   HELPERS
===================================================== */

const formatDate = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatNumber = (
  value: number | string | null | undefined,
) =>
  Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

const buildWeekOptions = (calendar: any): CommissionWeekOption[] => {
  if (!calendar?.months?.length) return [];

  const map = new Map<number, CommissionWeekOption>();

  calendar.months.forEach((month: any) => {
    month.weeks?.forEach((week: any) => {
      const weekNo = Number(week.week_no);

      if (!Number.isFinite(weekNo)) return;

      const existing = map.get(weekNo);

      if (!existing) {
        map.set(weekNo, {
          week_no: weekNo,
          start_date: week.start_date,
          end_date: week.end_date,
          label: `Week ${weekNo}`,
          is_current: week.is_current === true,
        });
      } else if (week.is_current === true) {
        existing.is_current = true;
      }
    });
  });

  const options = Array.from(map.values());

  const currentWeekNo = options.find(
    (option) => option.is_current,
  )?.week_no;

  return options.sort((a, b) => {
    if (a.is_current) return -1;
    if (b.is_current) return 1;

    if (currentWeekNo == null) {
      return b.week_no - a.week_no;
    }

    const aIsPast = a.week_no < currentWeekNo;
    const bIsPast = b.week_no < currentWeekNo;

    if (aIsPast && bIsPast) {
      return b.week_no - a.week_no;
    }

    if (!aIsPast && !bIsPast) {
      return a.week_no - b.week_no;
    }

    return aIsPast ? -1 : 1;
  });
};

const getRowPeriodLabel = (row: CommissionExportRow) => {
  if (row.week != null) return `W${row.week}`;

  const labels =
    row.breakdown?.map((item) => item.label).filter(Boolean) ?? [];

  return labels.length ? labels.join(" + ") : "—";
};

const rowMatchesSearch = (
  row: CommissionExportRow,
  query: string,
) => {
  if (!query) return true;

  const breakdownText = (row.breakdown ?? [])
    .map(
      (item) =>
        `${item.label} ${item.start} ${item.end} ${item.type}`,
    )
    .join(" ");

  return [
    row.ba_id,
    row.distributor_name,
    row.email,
    row.bank_ifsc,
    row.bank_holder_name,
    row.bank_account_number,
    row.gst_in,
    row.pan_number,
    String(row.week ?? ""),
    String(row.year ?? ""),
    breakdownText,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(query);
};

/* =====================================================
   EXCEL EXPORT
===================================================== */

const EXCEL_HEADERS = [
  "BA ID",
  "Distributor Name",
  "Email",
  "Week",
  "Year",
  "Gross Commission (INR)",
  "TDS Amount",
  "Net Commission",
  "GSTIN",
  "PAN Number",
  "PAN Verified",
  "Name at Bank",
  "Bank Account Number",
  "Bank IFSC Code",
];

const buildExcelSheet = (
  rows: CommissionExportRow[],
  selectedYear: number,
  selectedWeek: number | null,
) => {
  const body = rows.map((row) => {
    const firstPeriodLabel =
      row.breakdown?.find((item) => item.label)?.label ?? "";

    const parsedPeriod = firstPeriodLabel.match(
      /W(\d{1,2})-(\d{4})/i,
    );

    const weekValue =
      row.week ??
      (parsedPeriod
        ? Number(parsedPeriod[1])
        : selectedWeek ?? "");

    const yearValue =
      row.year ??
      (parsedPeriod
        ? Number(parsedPeriod[2])
        : selectedYear);

    return [
      String(row.ba_id ?? ""),
      String(row.distributor_name ?? ""),
      String(row.email ?? ""),
      weekValue,
      yearValue,
      row.gross_commission ?? "",
      row.tds_amount ?? "",
      row.net_commission ?? "",
      String(row.gst_in ?? ""),
      String(row.pan_number ?? ""),
      row.pan_verified === true
        ? "Yes"
        : row.pan_verified === false
          ? "No"
          : "",
      String(row.bank_holder_name ?? ""),
      String(row.bank_account_number ?? ""),
      String(row.bank_ifsc ?? ""),
    ];
  });

  const worksheet = XLSX.utils.aoa_to_sheet([
    EXCEL_HEADERS,
    ...body,
  ]);

  worksheet["!cols"] = [
    { wch: 19 },
    { wch: 29 },
    { wch: 34 },
    { wch: 10 },
    { wch: 10 },
    { wch: 24 },
    { wch: 19 },
    { wch: 20 },
    { wch: 24 },
    { wch: 19 },
    { wch: 16 },
    { wch: 29 },
    { wch: 25 },
    { wch: 20 },
  ];

  // Preserve sensitive identifiers as text in Excel.
  for (
    let rowIndex = 1;
    rowIndex <= body.length;
    rowIndex += 1
  ) {
    [8, 9, 12, 13].forEach((columnIndex) => {
      const address = XLSX.utils.encode_cell({
        r: rowIndex,
        c: columnIndex,
      });

      const cell = worksheet[address];

      if (cell) {
        cell.t = "s";
        cell.v = String(cell.v ?? "");
        cell.z = "@";
      }
    });
  }

  return worksheet;
};

const exportToExcel = (
  commissionRows: CommissionExportRow[],
  purchaseNotRows: CommissionExportRow[],
  filename: string,
  selectedYear: number,
  selectedWeek: number | null,
  commissionSheetName: string,
) => {
  if (!commissionRows.length && !purchaseNotRows.length) {
    toast.error("No data available to export.");
    return;
  }

  const workbook = XLSX.utils.book_new();

  const commissionSheet = buildExcelSheet(
    commissionRows,
    selectedYear,
    selectedWeek,
  );

  const purchaseNotSheet = buildExcelSheet(
    purchaseNotRows,
    selectedYear,
    selectedWeek,
  );

  XLSX.utils.book_append_sheet(
    workbook,
    commissionSheet,
    commissionSheetName.slice(0, 31),
  );

  XLSX.utils.book_append_sheet(
    workbook,
    purchaseNotSheet,
    "Purchase Not Made",
  );

  workbook.Props = {
    Title: "Commission Report",
    Subject: "Commission and Purchase Not Made Report",
    Author: "IndieKonnect",
  };

  XLSX.writeFile(workbook, filename, {
    bookType: "xlsx",
    compression: true,
  });

  toast.success("Excel report downloaded successfully.");
};

/* =====================================================
   SMALL UI COMPONENTS
===================================================== */

const FieldLabel = ({
  children,
}: {
  children: React.ReactNode;
}) => (
  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-[#6B7280]">
    {children}
  </label>
);

const AccessDeniedState: React.FC = () => (
  <div className="flex min-h-[60vh] w-full items-center justify-center bg-[#F4F8FD] p-5">
    <div className="w-full max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#C23B32]">
        <FiFileText size={24} />
      </div>

      <h2 className="mt-5 text-lg font-bold text-[#111827]">
        Access Denied
      </h2>

      <p className="mt-2 text-sm leading-6 text-[#6B7280]">
        You do not have permission to view commission data.
      </p>
    </div>
  </div>
);

/* =====================================================
   WEEK DROPDOWN
===================================================== */

const WeekDropdown: React.FC<{
  options: CommissionWeekOption[];
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
}> = ({
  options,
  value,
  onChange,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () =>
      document.removeEventListener(
        "mousedown",
        handleClickOutside,
      );
  }, []);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;

    const query = search.toLowerCase();

    return options.filter(
      (option) =>
        option.week_no.toString().includes(query) ||
        formatDate(option.start_date)
          .toLowerCase()
          .includes(query) ||
        formatDate(option.end_date)
          .toLowerCase()
          .includes(query),
    );
  }, [options, search]);

  const selectedOption = options.find(
    (option) => option.week_no === value,
  );

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((previous) => !previous)}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-[#DCE3EC] bg-white px-3 text-sm font-semibold text-[#111827] outline-none transition hover:border-[#2D6FE8]/60 focus:border-[#2D6FE8] focus:ring-2 focus:ring-[#2D6FE8]/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-60"
      >
        <span className="flex min-w-0 items-center gap-2">
          <FiLayers
            size={15}
            className="shrink-0 text-[#6B7280]"
          />

          <span className="truncate">
            {value == null
              ? "All Weeks"
              : `${selectedOption?.label ?? `Week ${value}`}`}
          </span>
        </span>

        <FiChevronDown
          size={15}
          className={`shrink-0 text-[#6B7280] transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && !disabled && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 z-[100] mt-2 w-[300px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-xl"
          >
            <div className="border-b border-[#EDF1F6] p-2.5">
              <div className="relative">
                <FiSearch
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
                />

                <input
                  type="text"
                  placeholder="Search week or date..."
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  onClick={(event) => event.stopPropagation()}
                  className="h-9 w-full rounded-lg border border-[#E5EBF2] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#111827] outline-none focus:border-[#2D6FE8] focus:bg-white"
                />
              </div>
            </div>

            <div className="custom-scrollbar max-h-[280px] overflow-y-auto p-1.5">
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setIsOpen(false);
                  setSearch("");
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs transition ${
                  value === null
                    ? "bg-[#EAF3FF] font-bold text-[#2D6FE8]"
                    : "text-[#374151] hover:bg-[#F7F9FC]"
                }`}
              >
                All Weeks

                {value === null && <FiCheck size={15} />}
              </button>

              {filteredOptions.length === 0 ? (
                <p className="px-3 py-5 text-center text-xs text-[#9CA3AF]">
                  No weeks found.
                </p>
              ) : (
                filteredOptions.map((option) => (
                  <button
                    key={option.week_no}
                    type="button"
                    onClick={() => {
                      onChange(option.week_no);
                      setIsOpen(false);
                      setSearch("");
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs transition ${
                      value === option.week_no
                        ? "bg-[#EAF3FF] font-bold text-[#2D6FE8]"
                        : "text-[#374151] hover:bg-[#F7F9FC]"
                    }`}
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="flex items-center gap-2">
                        <span>{option.label}</span>

                        {option.is_current && (
                          <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">
                            CURRENT
                          </span>
                        )}
                      </span>

                      <span className="mt-1 text-[10px] font-normal text-[#9CA3AF]">
                        {formatDate(option.start_date)} –{" "}
                        {formatDate(option.end_date)}
                      </span>
                    </span>

                    {value === option.week_no && (
                      <FiCheck
                        size={15}
                        className="shrink-0"
                      />
                    )}
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* =====================================================
   MAIN COMMISSION VIEW
===================================================== */

const CommissionView: React.FC = () => {
  const currentYear = new Date().getFullYear();

  /* =====================================================
     PERMISSIONS
  ===================================================== */

  const {
    hasPermission,
    hasModuleAccess,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const hasAnyPermission = useCallback(
    (keys: string[]) =>
      keys.some((key) => hasPermission(key)),
    [hasPermission],
  );

  const canViewCommission = useMemo(
    () =>
      isSuperAdmin ||
      hasModuleAccess("finance") ||
      hasModuleAccess("Finance") ||
      hasAnyPermission(VIEW_PERMISSION_KEYS),
    [
      isSuperAdmin,
      hasModuleAccess,
      hasAnyPermission,
    ],
  );

  const canExportCommission = useMemo(
    () =>
      isSuperAdmin ||
      hasModuleAccess("finance") ||
      hasModuleAccess("Finance") ||
      hasAnyPermission(EXPORT_PERMISSION_KEYS),
    [
      isSuperAdmin,
      hasModuleAccess,
      hasAnyPermission,
    ],
  );

  /* =====================================================
     LOGO
  ===================================================== */

  const [logoUrl, setLogoUrl] = useState<string | null>(
    DEFAULT_LOGO_URL,
  );

  const [logoLoading, setLogoLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchLogo = async () => {
      try {
        const response: any = await logoApi.getLogo();

        const possibleLogos: unknown[] = [
          response?.data?.data?.logo,
          response?.data?.logo,
          response?.data?.data?.data?.logo,
          response?.data?.data?.logo_url,
          response?.data?.logo_url,
          response?.logo,
        ];

        const resolvedLogo = possibleLogos.find(
          (value): value is string =>
            typeof value === "string" &&
            /^https?:\/\//i.test(value.trim()),
        );

        if (!cancelled && resolvedLogo) {
          setLogoUrl(resolvedLogo.trim());
        }
      } catch (error) {
        console.error("Logo API error:", error);
      } finally {
        if (!cancelled) {
          setLogoLoading(false);
        }
      }
    };

    void fetchLogo();

    return () => {
      cancelled = true;
    };
  }, []);

  /* =====================================================
     FILTER STATE
  ===================================================== */

  const [selectedYear, setSelectedYear] = useState(currentYear);

  const [selectedWeek, setSelectedWeek] =
    useState<number | null>(null);

  const [draftFromDate, setDraftFromDate] = useState("");
  const [draftToDate, setDraftToDate] = useState("");

  const [appliedFilters, setAppliedFilters] =
    useState<AppliedCommissionFilters | null>(null);

  /* =====================================================
     WEEK OPTIONS
  ===================================================== */

  const [weekOptions, setWeekOptions] = useState<
    CommissionWeekOption[]
  >([]);

  const [weekOptionsLoading, setWeekOptionsLoading] =
    useState(false);

  const weekRequestIdRef = useRef(0);

  /* =====================================================
     DATA STATE
  ===================================================== */

  const [search, setSearch] = useState("");

  const [data, setData] =
    useState<CommissionResponse | null>(null);

  const [loading, setLoading] = useState(false);

  const [refreshing, setRefreshing] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  const requestIdRef = useRef(0);

  /* =====================================================
     FETCH WEEK OPTIONS
  ===================================================== */

  const fetchWeekOptions = useCallback(async () => {
    if (!canViewCommission) return;

    const requestId = ++weekRequestIdRef.current;

    try {
      setWeekOptionsLoading(true);

      const response = await commissionApi.getCalendar(
        0,
        selectedYear,
      );

      if (requestId !== weekRequestIdRef.current) return;

      if (
        response.data?.success &&
        response.data?.calendar
      ) {
        setWeekOptions(
          buildWeekOptions(response.data.calendar),
        );
      } else {
        setWeekOptions([]);
      }
    } catch (error) {
      if (requestId !== weekRequestIdRef.current) return;

      console.error("Week options API error:", error);
      setWeekOptions([]);
    } finally {
      if (requestId === weekRequestIdRef.current) {
        setWeekOptionsLoading(false);
      }
    }
  }, [selectedYear, canViewCommission]);

  useEffect(() => {
    if (permissionsLoading) return;

    if (canViewCommission) {
      void fetchWeekOptions();
    }

    return () => {
      weekRequestIdRef.current += 1;
    };
  }, [
    permissionsLoading,
    canViewCommission,
    fetchWeekOptions,
  ]);

  /* =====================================================
     FETCH COMMISSION
  ===================================================== */

  const fetchCommission = useCallback(
    async (
      filters: AppliedCommissionFilters,
      isRefresh = false,
    ) => {
      if (!canViewCommission) return;

      const requestId = ++requestIdRef.current;

      const hasDateFilter = Boolean(
        filters.fromDate || filters.toDate,
      );

      const apiWeek: number | null = hasDateFilter
        ? null
        : filters.week ?? 0;

      try {
        setErrorMessage("");

        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
          setData(null);
        }

        const response = await commissionApi.getCalendar(
          apiWeek,
          filters.year,
          filters.fromDate || undefined,
          filters.toDate || undefined,
        );

        if (requestId !== requestIdRef.current) return;

        if (response.data?.success) {
          setData(response.data as CommissionResponse);

          if (response.data?.calendar) {
            setWeekOptions(
              buildWeekOptions(response.data.calendar),
            );
          }
        } else {
          const message =
            response.data?.message ||
            "Unable to fetch commission data.";

          setErrorMessage(message);
          toast.error(message);
        }
      } catch (error: any) {
        if (requestId !== requestIdRef.current) return;

        console.error("Commission API error:", error);

        const message =
          error?.response?.data?.message ||
          error?.message ||
          "Unable to fetch commission data.";

        setErrorMessage(message);
        toast.error(message);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [canViewCommission],
  );

  /* =====================================================
     FILTER ACTIONS
  ===================================================== */

  const hasAppliedFilters = appliedFilters !== null;

  const hasPendingChanges = Boolean(
    appliedFilters &&
      (
        selectedYear !== appliedFilters.year ||
        selectedWeek !== appliedFilters.week ||
        draftFromDate !== appliedFilters.fromDate ||
        draftToDate !== appliedFilters.toDate
      ),
  );

  const canReset = Boolean(
    hasAppliedFilters ||
      selectedYear !== currentYear ||
      selectedWeek !== null ||
      draftFromDate ||
      draftToDate ||
      search,
  );

  const handleYearChange = (value: string) => {
    const nextYear = Number(value);

    if (
      !Number.isInteger(nextYear) ||
      nextYear === selectedYear
    ) {
      return;
    }

    setSelectedYear(nextYear);
    setSelectedWeek(null);
    setDraftFromDate("");
    setDraftToDate("");
    setWeekOptions([]);
  };

  const handleWeekChange = (
    value: number | null,
  ) => {
    setSelectedWeek(value);
  };

  const handleFromDateChange = (value: string) => {
    if (value && draftToDate && value > draftToDate) {
      toast.error(
        "From date cannot be later than To date.",
      );
      return;
    }

    setDraftFromDate(value);
  };

  const handleToDateChange = (value: string) => {
    if (value && draftFromDate && value < draftFromDate) {
      toast.error(
        "To date cannot be earlier than From date.",
      );
      return;
    }

    setDraftToDate(value);
  };

  const handleApplyFilter = () => {
    if (!canViewCommission) {
      toast.error(
        "You do not have permission to view commission data.",
      );
      return;
    }

    if (loading || refreshing) return;

    if (
      draftFromDate &&
      draftToDate &&
      draftFromDate > draftToDate
    ) {
      toast.error(
        "From date cannot be later than To date.",
      );
      return;
    }

    const filters: AppliedCommissionFilters = {
      year: selectedYear,
      week: selectedWeek,
      fromDate: draftFromDate,
      toDate: draftToDate,
    };

    setAppliedFilters(filters);

    void fetchCommission(filters);
  };

  const handleReset = () => {
    requestIdRef.current += 1;

    setSelectedYear(currentYear);
    setSelectedWeek(null);

    setDraftFromDate("");
    setDraftToDate("");

    setAppliedFilters(null);

    setSearch("");
    setData(null);
    setErrorMessage("");

    setLoading(false);
    setRefreshing(false);
  };

  const handleRefresh = () => {
    if (!canViewCommission) {
      toast.error(
        "You do not have permission to view commission data.",
      );
      return;
    }

    if (!appliedFilters) {
      toast.error("Please apply filters first.");
      return;
    }

    if (loading || refreshing) return;

    void fetchCommission(appliedFilters, true);
  };

  /* =====================================================
     API DATA
  ===================================================== */

  const rows = useMemo(
    () => data?.data || [],
    [data],
  );

  const purchaseNotRows = useMemo(
    () => data?.purchase_not || [],
    [data],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rows.filter((row) =>
      rowMatchesSearch(row, query),
    );
  }, [rows, search]);

  const filteredPurchaseNotRows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return purchaseNotRows.filter((row) =>
      rowMatchesSearch(row, query),
    );
  }, [purchaseNotRows, search]);

  /* =====================================================
     EXCEL DOWNLOAD
  ===================================================== */

  const handleDownloadExcel = () => {
    if (!canExportCommission) {
      toast.error(
        "You do not have permission to export commission data.",
      );
      return;
    }

    if (!appliedFilters) {
      toast.error("Please apply filters first.");
      return;
    }

    if (
      !filteredRows.length &&
      !filteredPurchaseNotRows.length
    ) {
      toast.error("No data available to export.");
      return;
    }

    const filters = appliedFilters;

    let filename: string;
    let commissionSheetName: string;

    if (filters.fromDate || filters.toDate) {
      filename =
        `commission-date-range-${filters.year}-` +
        `${filters.fromDate || "start"}-to-` +
        `${filters.toDate || "end"}.xlsx`;

      commissionSheetName =
        `Date Range-${filters.year}`;
    } else if (filters.week !== null) {
      filename = `W${filters.week}-${filters.year}.xlsx`;

      commissionSheetName =
        `W${filters.week}-${filters.year}`;
    } else {
      filename = `Year-${filters.year}.xlsx`;

      commissionSheetName =
        `Year-${filters.year}`;
    }

    exportToExcel(
      filteredRows,
      filteredPurchaseNotRows,
      filename,
      filters.year,
      filters.week,
      commissionSheetName,
    );
  };

  /* =====================================================
     DISPLAY PERIOD
  ===================================================== */

  const displayPeriod = useMemo(() => {
    if (!appliedFilters) return "Not Applied";

    if (
      appliedFilters.fromDate ||
      appliedFilters.toDate
    ) {
      return `${
        appliedFilters.fromDate
          ? formatDate(appliedFilters.fromDate)
          : "Start"
      } – ${
        appliedFilters.toDate
          ? formatDate(appliedFilters.toDate)
          : "Present"
      }`;
    }

    return appliedFilters.week == null
      ? "All Weeks"
      : `Week ${appliedFilters.week}`;
  }, [appliedFilters]);

  const yearOptions = useMemo(
    () =>
      Array.from(
        { length: 7 },
        (_, index) => currentYear - 3 + index,
      ),
    [currentYear],
  );

  /* =====================================================
     PAGE STATES
  ===================================================== */

  const pageLoading =
    permissionsLoading || logoLoading;

  if (pageLoading) {
    return (
      <PermissionLoadingState logoUrl={logoUrl} />
    );
  }

  if (!canViewCommission) {
    return <AccessDeniedState />;
  }

  /* =====================================================
     UI
  ===================================================== */

  return (
    <motion.div
      className="min-h-screen w-full bg-white px-4 py-5 font-poppins sm:px-6 sm:py-6 lg:px-8"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      {/* =================================================
          HEADER
      ================================================= */}

      <motion.div
        variants={itemVariants}
        className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-center"
      >
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#2D6FE8]" />
            <span className="h-2 w-2 rounded-full bg-[#FACC15]" />
            <span className="h-2 w-2 rounded-full bg-[#4F8FF7]" />

            <span className="ml-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#2D6FE8]">
              Finance Management
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#111827] sm:text-[25px]">
            Commission Data
          </h1>

          <p className="mt-1.5 text-sm leading-6 text-[#6B7280]">
            Filter by week, year or custom date range, then export
            both reports to an Excel workbook.
          </p>
        </div>

        {/* HEADER ACTIONS */}

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={
              loading ||
              refreshing ||
              !hasAppliedFilters
            }
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#DCE3EC] bg-white px-4 text-sm font-semibold text-[#374151] shadow-sm transition hover:border-[#2D6FE8]/40 hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FiRefreshCw
              size={16}
              className={`text-[#2D6FE8] ${
                refreshing ? "animate-spin" : ""
              }`}
            />

            Refresh
          </button>

          {canExportCommission && (
            <button
              type="button"
              onClick={handleDownloadExcel}
              disabled={
                loading ||
                !hasAppliedFilters ||
                (!filteredRows.length &&
                  !filteredPurchaseNotRows.length)
              }
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#2D6FE8] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiDownload size={16} />

              Export Excel
            </button>
          )}
        </div>
      </motion.div>

      {/* =================================================
          FILTER PANEL
      ================================================= */}

      <motion.div
        variants={itemVariants}
        className="mb-6 overflow-visible rounded-[20px] border border-[#DCE3EC] bg-white shadow-[0_2px_12px_rgba(15,23,42,0.035)]"
      >
        {/* FILTERS */}

        <div className="p-4 sm:p-5">
          <div
            className="
              grid grid-cols-1 gap-4
              sm:grid-cols-2
              lg:grid-cols-[minmax(240px,1.7fr)_110px_minmax(145px,0.95fr)_minmax(145px,1fr)_minmax(145px,1fr)_136px_105px]
              lg:items-end
              lg:gap-2.5
              xl:gap-3
            "
          >
            {/* SEARCH */}

            <div className="min-w-0">
              <FieldLabel>Search</FieldLabel>

              <div className="group relative">
                <FiSearch
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7B8794] transition group-focus-within:text-[#2D6FE8]"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="BA ID, name, email..."
                  className="h-11 w-full rounded-lg border border-[#D6DFE9] bg-[#F8FAFC] pl-11 pr-10 text-sm text-[#111827] outline-none transition placeholder:text-[#9CA3AF] hover:border-[#C1D0E1] focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#2D6FE8]/10"
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] transition hover:text-[#C23B32]"
                  >
                    <FiX size={15} />
                  </button>
                )}
              </div>
            </div>

            {/* YEAR */}

            <div className="min-w-0">
              <FieldLabel>Year</FieldLabel>

              <div className="relative">
                <FiCalendar
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7B8794]"
                />

                <select
                  value={selectedYear}
                  onChange={(event) =>
                    handleYearChange(event.target.value)
                  }
                  aria-label="Select year"
                  className="h-11 w-full cursor-pointer appearance-none rounded-lg border border-[#D6DFE9] bg-white pl-9 pr-8 text-sm font-semibold text-[#111827] outline-none transition hover:border-[#2D6FE8]/50 focus:border-[#2D6FE8] focus:ring-2 focus:ring-[#2D6FE8]/10"
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>

                <FiChevronDown
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#7B8794]"
                />
              </div>
            </div>

            {/* WEEK */}

            <div className="min-w-0">
              <FieldLabel>Week</FieldLabel>

              <WeekDropdown
                options={weekOptions}
                value={selectedWeek}
                onChange={handleWeekChange}
                disabled={
                  weekOptionsLoading ||
                  !weekOptions.length
                }
              />

              {weekOptionsLoading && (
                <p className="mt-1 text-[10px] text-[#9CA3AF]">
                  Loading weeks...
                </p>
              )}
            </div>

            {/* FROM DATE */}

            <div className="min-w-0">
              <FieldLabel>From Date</FieldLabel>

              <div className="relative">
                <input
                  id="commission-from-date"
                  type="date"
                  value={draftFromDate}
                  max={draftToDate || undefined}
                  onChange={(event) =>
                    handleFromDateChange(event.target.value)
                  }
                  className="h-11 w-full min-w-0 rounded-lg border border-[#D6DFE9] bg-white px-3 text-sm font-medium text-[#374151] outline-none transition hover:border-[#2D6FE8]/50 focus:border-[#2D6FE8] focus:ring-2 focus:ring-[#2D6FE8]/10"
                />
              </div>
            </div>

            {/* TO DATE */}

            <div className="min-w-0">
              <FieldLabel>To Date</FieldLabel>

              <div className="relative">
                <input
                  id="commission-to-date"
                  type="date"
                  value={draftToDate}
                  min={draftFromDate || undefined}
                  onChange={(event) =>
                    handleToDateChange(event.target.value)
                  }
                  className="h-11 w-full min-w-0 rounded-lg border border-[#D6DFE9] bg-white px-3 text-sm font-medium text-[#374151] outline-none transition hover:border-[#2D6FE8]/50 focus:border-[#2D6FE8] focus:ring-2 focus:ring-[#2D6FE8]/10"
                />
              </div>
            </div>

            {/* APPLY FILTER */}

            <div className="min-w-0">
              <FieldLabel>
                <span className="invisible">Apply</span>
              </FieldLabel>

              <button
                type="button"
                onClick={handleApplyFilter}
                disabled={loading || refreshing}
                className="flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#2D6FE8] px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <FiRefreshCw
                    size={15}
                    className="animate-spin"
                  />
                ) : (
                  <FiCheck size={16} />
                )}

                Apply Filter
              </button>
            </div>

            {/* RESET */}

            <div className="min-w-0">
              <FieldLabel>
                <span className="invisible">Reset</span>
              </FieldLabel>

              <button
                type="button"
                onClick={handleReset}
                disabled={!canReset}
                className="flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#E1E6ED] bg-white px-3 text-sm font-semibold text-[#6B7280] transition hover:border-[#F0B7B3] hover:bg-[#FEF5F5] hover:text-[#C23B32] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FiX size={16} />
                Reset
              </button>
            </div>
          </div>

          {/* FILTER DESCRIPTION */}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#858E9A]">
              Select your filters and click Apply Filter to load commission data.
            </p>

            {hasPendingChanges && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7E6] px-3 py-1 text-[10px] font-semibold text-[#B7791F]">
                <FiClock size={12} />
                Unapplied filter changes
              </span>
            )}
          </div>
        </div>

        {/* APPLIED DATE RANGE */}

        {appliedFilters &&
          (appliedFilters.fromDate ||
            appliedFilters.toDate) && (
            <div className="flex flex-wrap items-center gap-3 border-t border-[#E8EDF3] bg-[#FAFCFF] px-4 py-3 sm:px-5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
                Applied Date Range
              </span>

              <span className="rounded-lg border border-[#DCE6F2] bg-[#EAF3FF] px-3 py-1.5 text-[11px] font-semibold text-[#2D6FE8]">
                From:{" "}
                {appliedFilters.fromDate
                  ? formatDate(appliedFilters.fromDate)
                  : "Not set"}
              </span>

              <span className="rounded-lg border border-[#DCE6F2] bg-[#EAF3FF] px-3 py-1.5 text-[11px] font-semibold text-[#2D6FE8]">
                To:{" "}
                {appliedFilters.toDate
                  ? formatDate(appliedFilters.toDate)
                  : "Not set"}
              </span>
            </div>
          )}
      </motion.div>

      {/* =================================================
          SELECTED PERIOD SUMMARY
      ================================================= */}

      {!loading &&
        data?.week_range &&
        appliedFilters && (
          <motion.div
            variants={itemVariants}
            className="mb-5 flex flex-col justify-between gap-4 rounded-2xl border border-[#DCE6F2] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                <FiTrendingUp size={20} />
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#2D6FE8]">
                  Selected Period
                </p>

                <h2 className="mt-1 text-base font-bold text-[#111827]">
                  {displayPeriod} • {appliedFilters.year}
                </h2>

                <p className="mt-1 text-xs text-[#858E9A]">
                  {formatDate(data.week_range.start)} –{" "}
                  {formatDate(data.week_range.end)}
                </p>
              </div>
            </div>

            {data.summary && (
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-[#8B95A3]">
                    Distributors
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#111827]">
                    {formatNumber(
                      data.summary.total_distributors,
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-[#8B95A3]">
                    Gross
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#111827]">
                    ₹{formatNumber(data.summary.total_gross)}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-[#8B95A3]">
                    TDS
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#C23B32]">
                    ₹{formatNumber(data.summary.total_tds)}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-[#8B95A3]">
                    Net
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#15803D]">
                    ₹{formatNumber(data.summary.total_net)}
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        )}

      {/* =================================================
          COMMISSION TABLE PANEL
      ================================================= */}

      <motion.div
        variants={itemVariants}
        className="overflow-hidden rounded-[20px] border border-[#DCE3EC] bg-white shadow-[0_2px_12px_rgba(15,23,42,0.035)]"
      >
        {/* TABLE HEADER */}

        <div className="flex flex-col justify-between gap-3 border-b border-[#E7EDF4] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
                <FiFileText size={17} />
              </div>

              <div>
                <h2 className="text-sm font-bold text-[#111827]">
                  Commission Records
                </h2>

                <p className="mt-0.5 text-[11px] text-[#8B95A3]">
                  Distributor commission and payment information
                </p>
              </div>
            </div>
          </div>

          {hasAppliedFilters && !loading && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-[#DCE6F2] bg-[#F8FAFC] px-3 py-1.5 text-[10px] font-semibold text-[#6B7280]">
                Period: {displayPeriod}
              </span>

              <span className="rounded-lg bg-[#EAF3FF] px-3 py-1.5 text-[10px] font-bold text-[#2D6FE8]">
                {filteredRows.length.toLocaleString("en-IN")} Records
              </span>
            </div>
          )}
        </div>

        {/* TABLE BODY */}

        <div className="relative min-h-[300px]">
          {/* LOADING */}

          {loading ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center px-5">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                <FiRefreshCw
                  size={24}
                  className="animate-spin"
                />
              </div>

              <p className="mt-4 text-sm font-bold text-[#111827]">
                Loading commission data...
              </p>

              <p className="mt-1 text-xs text-[#9CA3AF]">
                Please wait while we fetch your records.
              </p>
            </div>
          ) : !hasAppliedFilters ? (
            /* INITIAL STATE */

            <div className="flex min-h-[360px] flex-col items-center justify-center px-5 py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                <FiLayers size={27} />
              </div>

              <h3 className="mt-5 text-base font-bold text-[#111827]">
                Commission Data
              </h3>

              <p className="mt-1.5 max-w-md text-xs leading-6 text-[#8B95A3]">
                Select a year, week or custom date range from
                the filters above and click Apply Filter to
                view commission records.
              </p>

              <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-[10px] font-medium text-[#8B95A3]">
                <FiFilter size={13} />
                Your commission report will appear here.
              </div>
            </div>
          ) : errorMessage && !data ? (
            /* ERROR STATE */

            <div className="flex min-h-[320px] flex-col items-center justify-center px-5 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#C23B32]">
                <FiAlertCircle size={25} />
              </div>

              <h3 className="mt-4 text-base font-bold text-[#111827]">
                Unable to load commission data
              </h3>

              <p className="mt-1.5 max-w-lg text-xs leading-6 text-[#6B7280]">
                {errorMessage}
              </p>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-xs font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-50"
              >
                <FiRefreshCw
                  size={14}
                  className={
                    refreshing ? "animate-spin" : ""
                  }
                />
                Try Again
              </button>
            </div>
          ) : filteredRows.length > 0 ? (
            /* COMMISSION TABLE */

            <div className="custom-scrollbar w-full overflow-x-auto">
              <table className="min-w-[1450px] w-full border-collapse text-left">
                <thead className="bg-[#F5F8FC]">
                  <tr>
                    {[
                      "S.No",
                      "BA ID",
                      "Distributor",
                      "Email",
                      "Period",
                      "Gross (₹)",
                      "TDS Rate",
                      "TDS (₹)",
                      "Net (₹)",
                      "GSTIN",
                      "PAN Number",
                      "PAN Verified",
                      "Bank Holder",
                      "Account",
                      "IFSC",
                    ].map((heading, index) => (
                      <th
                        key={heading}
                        className={`whitespace-nowrap border-b border-[#E4EAF1] px-3.5 py-4 text-[10px] font-bold uppercase tracking-wide text-[#687589] ${
                          index === 0 || index === 11
                            ? "text-center"
                            : ""
                        } ${
                          index === 5 ||
                          index === 6 ||
                          index === 7 ||
                          index === 8
                            ? "text-right"
                            : ""
                        }`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#EDF1F5]">
                  {filteredRows.map((row, index) => (
                    <tr
                      key={`${row.ba_id}-${row.week ?? getRowPeriodLabel(row)}-${index}`}
                      className="transition-colors hover:bg-[#F8FBFF]"
                    >
                      {/* SERIAL */}

                      <td className="px-3.5 py-4 text-center text-xs font-semibold text-[#9CA3AF]">
                        {index + 1}
                      </td>

                      {/* BA ID */}

                      <td className="px-3.5 py-4">
                        <span className="inline-flex rounded-md bg-[#EAF3FF] px-2.5 py-1.5 text-[10px] font-bold text-[#2D6FE8]">
                          {row.ba_id || "—"}
                        </span>
                      </td>

                      {/* DISTRIBUTOR */}

                      <td className="px-3.5 py-4">
                        <span className="text-xs font-semibold text-[#111827]">
                          {row.distributor_name || "—"}
                        </span>
                      </td>

                      {/* EMAIL */}

                      <td className="px-3.5 py-4 text-xs text-[#6B7280]">
                        {row.email || "—"}
                      </td>

                      {/* PERIOD */}

                      <td className="px-3.5 py-4 text-center">
                        <span className="inline-flex rounded-full bg-[#F0F5FC] px-2.5 py-1 text-[10px] font-bold text-[#2D6FE8]">
                          {getRowPeriodLabel(row)}
                        </span>
                      </td>

                      {/* GROSS */}

                      <td className="px-3.5 py-4 text-right text-xs font-semibold tabular-nums text-[#111827]">
                        {formatNumber(row.gross_commission)}
                      </td>

                      {/* TDS RATE */}

                      <td className="px-3.5 py-4 text-right text-xs text-[#374151]">
                        {row.tds_rate_percent != null
                          ? `${row.tds_rate_percent}%`
                          : "—"}
                      </td>

                      {/* TDS */}

                      <td className="px-3.5 py-4 text-right text-xs font-semibold tabular-nums text-[#C23B32]">
                        {formatNumber(row.tds_amount)}
                      </td>

                      {/* NET */}

                      <td className="px-3.5 py-4 text-right text-xs font-bold tabular-nums text-[#15803D]">
                        {formatNumber(row.net_commission)}
                      </td>

                      {/* GSTIN */}

                      <td className="px-3.5 py-4 font-mono text-[11px] text-[#374151]">
                        {row.gst_in || "—"}
                      </td>

                      {/* PAN */}

                      <td className="px-3.5 py-4 font-mono text-[11px] text-[#374151]">
                        {row.pan_number || "—"}
                      </td>

                      {/* PAN VERIFIED */}

                      <td className="px-3.5 py-4 text-center">
                        {row.pan_verified === true ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[10px] font-bold text-[#15803D]">
                            <FiCheck size={11} />
                            Yes
                          </span>
                        ) : row.pan_verified === false ? (
                          <span className="inline-flex rounded-full bg-[#FEE2E2] px-2.5 py-1 text-[10px] font-bold text-[#C23B32]">
                            No
                          </span>
                        ) : (
                          <span className="text-xs text-[#9CA3AF]">
                            —
                          </span>
                        )}
                      </td>

                      {/* BANK HOLDER */}

                      <td className="px-3.5 py-4 text-xs text-[#374151]">
                        {row.bank_holder_name || "—"}
                      </td>

                      {/* ACCOUNT */}

                      <td className="px-3.5 py-4 font-mono text-[11px] text-[#374151]">
                        {row.bank_account_number || "—"}
                      </td>

                      {/* IFSC */}

                      <td className="px-3.5 py-4 font-mono text-[11px] font-semibold text-[#6B7280]">
                        {row.bank_ifsc || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            /* EMPTY SEARCH RESULTS */

            <div className="flex min-h-[320px] flex-col items-center justify-center px-5 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3F6FA] text-[#8B95A3]">
                <FiSearch size={24} />
              </div>

              <h3 className="mt-4 text-sm font-bold text-[#111827]">
                No commission records found
              </h3>

              <p className="mt-1.5 max-w-sm text-xs leading-6 text-[#9CA3AF]">
                No records match your search or selected filters.
                Try another week, year or date range.
              </p>

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-4 rounded-lg border border-[#DCE6F2] px-4 py-2 text-xs font-semibold text-[#2D6FE8] transition hover:bg-[#EAF3FF]"
                >
                  Clear Search
                </button>
              )}
            </div>
          )}
        </div>

        {/* =================================================
            FOOTER
        ================================================= */}

        {!loading &&
          !errorMessage &&
          hasAppliedFilters && (
            <div className="flex flex-col justify-between gap-2 border-t border-[#E7EDF4] bg-white px-4 py-4 sm:flex-row sm:items-center sm:px-5">
              <p className="text-xs text-[#8B95A3]">
                Showing{" "}
                <span className="font-bold text-[#111827]">
                  {filteredRows.length ? 1 : 0}
                </span>{" "}
                to{" "}
                <span className="font-bold text-[#111827]">
                  {filteredRows.length}
                </span>{" "}
                of{" "}
                <span className="font-bold text-[#111827]">
                  {filteredRows.length}
                </span>{" "}
                entries
              </p>

              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
                <FiFileText size={13} className="text-[#2D6FE8]" />

                {filteredRows.length.toLocaleString("en-IN")} matching
                record{filteredRows.length === 1 ? "" : "s"}
              </span>
            </div>
          )}
      </motion.div>
    </motion.div>
  );
};

export default CommissionView;
