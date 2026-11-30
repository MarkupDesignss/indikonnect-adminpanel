import React, { useEffect, useMemo, useState } from "react";
import {
  FiChevronLeft,
  FiChevronRight,
  FiEdit2,
  FiEye,
  FiImage,
  FiPackage,
  FiStar,
  FiTrash2,
  FiX,
  FiZoomIn,
} from "react-icons/fi";

import type { Product } from "@/api/endpoints/product";
import GlobalModal from "@/components/common/GlobalModal";

interface ProductTableProps {
  products: Product[];
  loading: boolean;
  currentPage: number;
  totalPages: number;
  totalEntries: number;
  startEntry: number;
  endEntry: number;
  onPageChange: (page: number) => void;
  onEdit: (product: Product) => void;
  onView: (product: Product) => void;
  onTrendingToggle: (product: Product, checked: boolean) => void;
  trendingLoadingId: number | null;
  onDealToggle: (product: Product, checked: boolean) => void;
  dealLoadingId: number | null;
  onBestSellerToggle: (product: Product, checked: boolean) => void;
  bestSellerLoadingId: number | null;
  onPurchasePermissionToggle: (product: Product, allowed: boolean) => void;
  purchasePermissionLoadingId: number | null;
  onPublishToggle: (product: Product, isPublished: boolean) => void;
  publishLoadingId: number | null;
  onPrimaryToggle?: (product: Product, isPrimary: boolean) => void;
  primaryLoadingId?: number | null;
  onDelete?: (product: Product) => void;
  canView?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canPublish?: boolean;
  canToggleTrending?: boolean;
  canToggleDeal?: boolean;
  canToggleBestSeller?: boolean;
  canTogglePurchasePermission?: boolean;
  canTogglePrimary?: boolean;
  highlightedProductId?: number | null;
}

const ITEMS_PER_PAGE = 10;
type FlagValue = boolean | number | string | null | undefined;

type ProductImageLike = {
  id?: number;
  image_url?: string;
  is_primary?: FlagValue;
};

const isEnabled = (value: FlagValue): boolean =>
  value === true ||
  value === 1 ||
  value === "1" ||
  (typeof value === "string" && value.toLowerCase() === "true");

const getProductFlag = (product: Product, key: string): boolean =>
  isEnabled((product as any)?.[key] as FlagValue);

const isAlwaysPurchaseEnabled = (product: Product): boolean => {
  const rawValue =
    (product as any)?.allowed_purchsed ??
    (product as any)?.allowed_purchased;
  return isEnabled(rawValue as FlagValue);
};

// IMPORTANT: Primary is a PRODUCT-level property, not an image-level property.
const isPrimaryProduct = (product: Product): boolean =>
  isEnabled((product as Product & { is_primary?: FlagValue }).is_primary);

// Image-level primary status is still used only to choose the preview image.
const isPrimaryImage = (image: ProductImageLike): boolean =>
  isEnabled(image?.is_primary);

const publishClass = (published: boolean) =>
  published
    ? "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]"
    : "border-[#D6E2F0] bg-[#F3F6FB] text-[#6B7280]";

const stockClass = (stock: number, threshold: number) => {
  if (stock <= 0) return "border-red-200 bg-red-50 text-red-600";
  if (stock <= threshold) return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-blue-100 bg-blue-50 text-blue-700";
};

const resetBodyScrollLock = () => {
  if (typeof document === "undefined") return;
  document.body.style.overflow = "";
  document.body.style.overflowY = "";
  document.body.style.paddingRight = "";
  document.documentElement.style.overflow = "";
};

// Header cells: compact, light weight, wrap into 2 lines so nothing overlaps
// and the table always fits the screen without horizontal scroll.
const thBaseClass =
  "px-2 py-3 text-left align-middle text-[10px] font-semibold uppercase leading-3 tracking-normal text-white whitespace-normal break-words";
const thToggleClass =
  "px-1 py-3 text-center align-middle text-[10px] font-semibold uppercase leading-3 tracking-normal text-white whitespace-normal break-words";

interface SlimSwitchProps {
  checked: boolean;
  disabled?: boolean;
  loading?: boolean;
  title: string;
  onChange: (checked: boolean) => void;
  activeColor?: "blue" | "teal" | "yellow" | "violet";
}

const SlimSwitch: React.FC<SlimSwitchProps> = ({
  checked,
  disabled = false,
  loading = false,
  title,
  onChange,
  activeColor = "blue",
}) => {
  const activeTrack =
    activeColor === "teal"
      ? "border-teal-600 bg-teal-500"
      : activeColor === "yellow"
        ? "border-amber-500 bg-amber-400"
        : activeColor === "violet"
          ? "border-violet-600 bg-gradient-to-r from-violet-600 to-indigo-500 shadow-[0_2px_8px_rgba(99,102,241,0.25)]"
          : "border-[#2D6FE8] bg-[#3B82F6]";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      title={title}
      disabled={disabled || loading}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-[2px] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#2D6FE8]/20 disabled:cursor-not-allowed disabled:opacity-60 ${
        checked ? activeTrack : "border-[#D6E2F0] bg-[#EEF2F9]"
      }`}
    >
      <span
        className={`block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-[16px]" : "translate-x-0"
        }`}
      />
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/65">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#2D6FE8]/25 border-t-[#2D6FE8]" />
        </span>
      )}
    </button>
  );
};

const ProductTable: React.FC<ProductTableProps> = ({
  products,
  loading,
  currentPage,
  totalPages,
  totalEntries,
  startEntry,
  endEntry,
  onPageChange,
  onEdit,
  onView,
  onTrendingToggle,
  trendingLoadingId,
  onDealToggle,
  dealLoadingId,
  onBestSellerToggle,
  bestSellerLoadingId,
  onPurchasePermissionToggle,
  purchasePermissionLoadingId,
  onPublishToggle,
  publishLoadingId,
  onPrimaryToggle,
  primaryLoadingId = null,
  onDelete,
  canView = true,
  canEdit = false,
  canDelete = false,
  canPublish = false,
  canToggleTrending = false,
  canToggleDeal = false,
  canToggleBestSeller = false,
  canTogglePurchasePermission = false,
  canTogglePrimary = false,
  highlightedProductId = null,
}) => {
  const [zoomedImage, setZoomedImage] = useState<{
    url: string;
    name: string;
  } | null>(null);

  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const hasAnyAction = canView || canEdit || canDelete;

  const columnWidths = useMemo(
    () => [
      3.5, // S.No
      5, // Image
      14, // Product
      8, // SKU
      8, // HSN
      8, // Retail Price
      5, // Stock
      10, // Status
      ...(canTogglePurchasePermission ? [7] : []),
      ...(canToggleTrending ? [6] : []),
      6, // Primary Product
      ...(canToggleBestSeller ? [6] : []),
      ...(canToggleDeal ? [6] : []),
      ...(hasAnyAction ? [8] : []),
    ],
    [
      canTogglePurchasePermission,
      canToggleTrending,
      canToggleBestSeller,
      canToggleDeal,
      hasAnyAction,
    ],
  );

  const totalColumnWidth = columnWidths.reduce(
    (total, width) => total + width,
    0,
  );

  const paginationPages = useMemo(() => {
    if (safeTotalPages <= 5) {
      return Array.from({ length: safeTotalPages }, (_, index) => index + 1);
    }
    if (currentPage <= 3) return [1, 2, 3, 4, 5];
    if (currentPage >= safeTotalPages - 2) {
      return [
        safeTotalPages - 4,
        safeTotalPages - 3,
        safeTotalPages - 2,
        safeTotalPages - 1,
        safeTotalPages,
      ];
    }
    return [
      currentPage - 2,
      currentPage - 1,
      currentPage,
      currentPage + 1,
      currentPage + 2,
    ];
  }, [currentPage, safeTotalPages]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setZoomedImage(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (zoomedImage) document.body.style.overflow = "hidden";
    else resetBodyScrollLock();
    return () => resetBodyScrollLock();
  }, [zoomedImage]);

  const openZoom = (url?: string, name?: string) => {
    if (url) setZoomedImage({ url, name: name || "Product image" });
  };

  const renderActions = (product: Product, compact = false) => (
    <div
      className={`flex items-center ${
        compact ? "gap-1.5" : "justify-center gap-1"
      }`}
    >
      {canView && (
        <button
          type="button"
          onClick={() => onView(product)}
          title="View product"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-[#2D6FE8] transition hover:bg-[#2D6FE8] hover:text-white"
        >
          <FiEye size={14} />
        </button>
      )}
      {canEdit && (
        <button
          type="button"
          onClick={() => onEdit(product)}
          title="Edit product"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-[#2D6FE8] hover:bg-[#2D6FE8] hover:text-white"
        >
          <FiEdit2 size={14} />
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          onClick={() => onDelete?.(product)}
          title="Delete product"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-red-600 transition hover:bg-red-600 hover:text-white"
        >
          <FiTrash2 size={14} />
        </button>
      )}
    </div>
  );

  const renderLoadingOrEmpty = () => (
    <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
        {loading ? (
          <FiPackage className="animate-pulse" size={22} />
        ) : (
          <FiPackage size={22} />
        )}
      </div>
      <p className="text-sm font-semibold text-slate-900">
        {loading ? "Loading products..." : "No products found"}
      </p>
      <p className="mt-1 max-w-sm text-xs text-slate-500">
        {loading
          ? "Please wait while we fetch your product inventory."
          : "There are no products matching your current search or filter."}
      </p>
    </div>
  );

  // This star toggles products.is_primary (0/1), not images[].is_primary.
  const renderPrimaryControl = (product: Product) => {
    const isPrimary = isPrimaryProduct(product);
    const isLoading = primaryLoadingId === product.id;

    if (canTogglePrimary && onPrimaryToggle) {
      return (
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onPrimaryToggle(product, !isPrimary)}
          title={isPrimary ? "Remove from Primary" : "Mark as Primary"}
          aria-label={isPrimary ? "Unstar product" : "Star product"}
          aria-pressed={isPrimary}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-60 ${
            isPrimary
              ? "border-amber-300 bg-amber-50 text-amber-500 hover:bg-amber-100"
              : "border-slate-200 bg-slate-50 text-slate-400 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-500"
          }`}
        >
          {isLoading ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-amber-300 border-t-amber-600" />
          ) : (
            <FiStar size={17} className={isPrimary ? "fill-current" : ""} />
          )}
        </button>
      );
    }

    return (
      <span
        title={isPrimary ? "Primary Product" : "Not Primary"}
        className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
          isPrimary
            ? "border-amber-300 bg-amber-50 text-amber-500"
            : "border-slate-200 bg-slate-50 text-slate-400"
        }`}
      >
        <FiStar size={17} className={isPrimary ? "fill-current" : ""} />
      </span>
    );
  };

  const renderProductControls = (product: Product) => {
    const published = getProductFlag(product, "is_published");
    const trending = getProductFlag(product, "is_trending");
    const bestSeller = getProductFlag(product, "is_best_seller");
    const deal = getProductFlag(product, "is_deal_of_the_day");
    const alwaysPurchase = isAlwaysPurchaseEnabled(product);
    const primary = isPrimaryProduct(product);

    return (
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {canPublish && (
          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Publish Status
            </p>
            <select
              value={published ? "published" : "unpublished"}
              disabled={publishLoadingId === product.id}
              onChange={(event) =>
                onPublishToggle(product, event.target.value === "published")
              }
              className={`h-8 w-full rounded-full border px-2 text-[10px] font-bold outline-none disabled:opacity-60 ${publishClass(published)}`}
            >
              <option value="published">Published</option>
              <option value="unpublished">Unpublished</option>
            </select>
          </div>
        )}

        {canTogglePurchasePermission && (
          <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Always Purchase
              </p>
              <p
                className={`mt-1 text-[10px] font-semibold ${
                  alwaysPurchase ? "text-violet-700" : "text-slate-400"
                }`}
              >
                {alwaysPurchase ? "Enabled" : "Off"}
              </p>
            </div>
            <SlimSwitch
              checked={alwaysPurchase}
              loading={purchasePermissionLoadingId === product.id}
              title={`Toggle Always Purchase for ${product.name}`}
              activeColor="violet"
              onChange={(allowed) =>
                onPurchasePermissionToggle(product, allowed)
              }
            />
          </div>
        )}

        {canToggleTrending && (
          <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Trending
              </p>
              <p
                className={`mt-1 text-[10px] font-semibold ${
                  trending ? "text-blue-700" : "text-slate-400"
                }`}
              >
                {trending ? "Enabled" : "Off"}
              </p>
            </div>
            <SlimSwitch
              checked={trending}
              loading={trendingLoadingId === product.id}
              title={`Toggle Trending for ${product.name}`}
              onChange={(checked) => onTrendingToggle(product, checked)}
            />
          </div>
        )}

        <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
              Primary Product
            </p>
            <p
              className={`mt-1 text-[10px] font-semibold ${
                primary ? "text-amber-600" : "text-slate-400"
              }`}
            >
              {primary ? "Starred" : "Unstarred"}
            </p>
          </div>
          {renderPrimaryControl(product)}
        </div>

        {canToggleBestSeller && (
          <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Best Seller
              </p>
              <p
                className={`mt-1 text-[10px] font-semibold ${
                  bestSeller ? "text-amber-700" : "text-slate-400"
                }`}
              >
                {bestSeller ? "Enabled" : "Off"}
              </p>
            </div>
            <SlimSwitch
              checked={bestSeller}
              loading={bestSellerLoadingId === product.id}
              title={`Toggle Best Seller for ${product.name}`}
              activeColor="yellow"
              onChange={(checked) => onBestSellerToggle(product, checked)}
            />
          </div>
        )}

        {canToggleDeal && (
          <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Deal of the Day
              </p>
              <p
                className={`mt-1 text-[10px] font-semibold ${
                  deal ? "text-teal-700" : "text-slate-400"
                }`}
              >
                {deal ? "Enabled" : "Off"}
              </p>
            </div>
            <SlimSwitch
              checked={deal}
              loading={dealLoadingId === product.id}
              title={`Toggle Deal of the Day for ${product.name}`}
              activeColor="teal"
              onChange={(checked) => onDealToggle(product, checked)}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop / tablet wide table (fits screen, no horizontal scroll) */}
      <div className="hidden w-full bg-white xl:block">
        <table className="w-full table-fixed border-collapse">
          <colgroup>
            {columnWidths.map((width, index) => (
              <col
                key={index}
                style={{ width: `${(width / totalColumnWidth) * 100}%` }}
              />
            ))}
          </colgroup>
          <thead>
            <tr className="bg-[#4F8FF7] text-left">
              {[
                "S.No",
                "Image",
                "Product",
                "SKU Code",
                "HSN Code",
                "Retail Price",
                "Stock",
                "Status",
              ].map((title) => (
                <th key={title} className={thBaseClass}>
                  {title}
                </th>
              ))}
              {canTogglePurchasePermission && (
                <th className={thToggleClass}>Always Purchase</th>
              )}
              {canToggleTrending && (
                <th className={thToggleClass}>Trending</th>
              )}
              <th className={thToggleClass}>Primary Product</th>
              {canToggleBestSeller && (
                <th className={thToggleClass}>Best Seller</th>
              )}
              {canToggleDeal && (
                <th className={thToggleClass}>Deal of Day</th>
              )}
              {hasAnyAction && <th className={thToggleClass}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading || products.length === 0 ? (
              <tr>
                <td colSpan={columnWidths.length}>{renderLoadingOrEmpty()}</td>
              </tr>
            ) : (
              products.map((product, index) => {
                const rowNumber =
                  (currentPage - 1) * ITEMS_PER_PAGE + index + 1;
                const images = product.images ?? [];
                const image = images.find(isPrimaryImage) ?? images[0];
                const stock = Number(product.stock_quantity || 0);
                const threshold = Number(product.low_stock_threshold || 0);
                const published = getProductFlag(product, "is_published");
                const isHighlighted = highlightedProductId === product.id;

                return (
                  <tr
                    key={product.id}
                    className={`border-b border-[#DCE6F2] transition-colors hover:bg-[#F7FAFF] ${
                      isHighlighted ? "bg-amber-50" : "bg-white"
                    }`}
                  >
                    <td className="px-2 py-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-[10px] font-semibold text-[#2D6FE8]">
                        {rowNumber}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      {image?.image_url ? (
                        <button
                          type="button"
                          onClick={() => openZoom(image.image_url, product.name)}
                          title="Zoom product image"
                          className="group relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                        >
                          <img
                            src={image.image_url}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white transition group-hover:bg-black/35">
                            <FiZoomIn
                              className="opacity-0 group-hover:opacity-100"
                              size={16}
                            />
                          </span>
                        </button>
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                          <FiImage size={18} />
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-3">
                      <p
                        className="truncate text-[11px] font-medium text-slate-900"
                        title={product.name}
                      >
                        {product.name}
                      </p>
                      <p
                        className="mt-0.5 truncate text-[10px] leading-4 text-slate-500"
                        title={product.description || ""}
                      >
                        {product.description || "No description"}
                      </p>
                    </td>
                    <td className="px-2 py-3">
                      <span
                        className="block truncate rounded-md bg-slate-50 px-1.5 py-1 font-mono text-[10px] text-slate-700"
                        title={product.product_code || "-"}
                      >
                        {product.product_code || "-"}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <span
                        className="block truncate rounded-md bg-blue-50 px-1.5 py-1 font-mono text-[10px] font-medium text-[#2D6FE8]"
                        title={String(product.hsn_code ?? "").trim() || "-"}
                      >
                        {String(product.hsn_code ?? "").trim() || "-"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-3">
                      <span className="text-[11px] font-semibold text-slate-900">
                        ₹{Number(product.retail_price || 0).toLocaleString("en-IN")}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <span
                        className={`inline-flex min-w-8 justify-center whitespace-nowrap rounded-full border px-1.5 py-1 text-[10px] font-medium ${stockClass(stock, threshold)}`}
                      >
                        {stock <= 0 ? "Out" : stock}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      {canPublish ? (
                        <select
                          value={published ? "published" : "unpublished"}
                          disabled={publishLoadingId === product.id}
                          onChange={(event) =>
                            onPublishToggle(
                              product,
                              event.target.value === "published",
                            )
                          }
                          className={`h-7 w-full rounded-full border px-1 text-[10px] font-medium outline-none disabled:opacity-60 ${publishClass(published)}`}
                        >
                          <option value="published">Published</option>
                          <option value="unpublished">Unpublished</option>
                        </select>
                      ) : (
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-medium ${publishClass(published)}`}
                        >
                          {published ? "Published" : "Unpublished"}
                        </span>
                      )}
                    </td>
                    {canTogglePurchasePermission && (
                      <td className="px-1 py-3">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <SlimSwitch
                            checked={isAlwaysPurchaseEnabled(product)}
                            loading={purchasePermissionLoadingId === product.id}
                            title={`Toggle Always Purchase for ${product.name}`}
                            activeColor="violet"
                            onChange={(allowed) =>
                              onPurchasePermissionToggle(product, allowed)
                            }
                          />
                          <span
                            className={`text-[9px] font-medium ${
                              isAlwaysPurchaseEnabled(product)
                                ? "text-violet-700"
                                : "text-slate-400"
                            }`}
                          >
                            {isAlwaysPurchaseEnabled(product) ? "Enabled" : "Off"}
                          </span>
                        </div>
                      </td>
                    )}
                    {canToggleTrending && (
                      <td className="px-1 py-3">
                        <div className="flex justify-center">
                          <SlimSwitch
                            checked={getProductFlag(product, "is_trending")}
                            loading={trendingLoadingId === product.id}
                            title={`Toggle Trending for ${product.name}`}
                            onChange={(checked) =>
                              onTrendingToggle(product, checked)
                            }
                          />
                        </div>
                      </td>
                    )}
                    <td className="px-1 py-3">
                      <div className="flex justify-center">
                        {renderPrimaryControl(product)}
                      </div>
                    </td>
                    {canToggleBestSeller && (
                      <td className="px-1 py-3">
                        <div className="flex justify-center">
                          <SlimSwitch
                            checked={getProductFlag(product, "is_best_seller")}
                            loading={bestSellerLoadingId === product.id}
                            title={`Toggle Best Seller for ${product.name}`}
                            activeColor="yellow"
                            onChange={(checked) =>
                              onBestSellerToggle(product, checked)
                            }
                          />
                        </div>
                      </td>
                    )}
                    {canToggleDeal && (
                      <td className="px-1 py-3">
                        <div className="flex justify-center">
                          <SlimSwitch
                            checked={getProductFlag(product, "is_deal_of_the_day")}
                            loading={dealLoadingId === product.id}
                            title={`Toggle Deal of the Day for ${product.name}`}
                            activeColor="teal"
                            onChange={(checked) =>
                              onDealToggle(product, checked)
                            }
                          />
                        </div>
                      </td>
                    )}
                    {hasAnyAction && (
                      <td className="px-1 py-3">{renderActions(product)}</td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile and tablet cards */}
      <div className="space-y-3 bg-white p-3 xl:hidden">
        {loading || products.length === 0
          ? renderLoadingOrEmpty()
          : products.map((product, index) => {
              const rowNumber =
                (currentPage - 1) * ITEMS_PER_PAGE + index + 1;
              const images = product.images ?? [];
              const image = images.find(isPrimaryImage) ?? images[0];
              const stock = Number(product.stock_quantity || 0);
              const threshold = Number(product.low_stock_threshold || 0);
              const published = getProductFlag(product, "is_published");
              const isHighlighted = highlightedProductId === product.id;

              return (
                <article
                  key={product.id}
                  className={`min-w-0 overflow-hidden rounded-xl border p-3 shadow-sm ${
                    isHighlighted
                      ? "border-amber-300 bg-amber-50/40"
                      : "border-[#DCE6F2] bg-white"
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    {image?.image_url ? (
                      <button
                        type="button"
                        onClick={() => openZoom(image.image_url, product.name)}
                        title="Zoom product image"
                        className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                      >
                        <img
                          src={image.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white transition group-hover:bg-black/30">
                          <FiZoomIn
                            className="opacity-0 group-hover:opacity-100"
                            size={16}
                          />
                        </span>
                      </button>
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                        <FiImage size={22} />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className="truncate text-sm font-bold text-slate-900"
                            title={product.name}
                          >
                            {product.name}
                          </p>
                          <p className="mt-1 truncate text-[10px] text-slate-500">
                            #{rowNumber} · SKU: {product.product_code || "-"}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-bold ${publishClass(published)}`}
                        >
                          {published ? "Published" : "Unpublished"}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-500">
                        {product.description || "No description"}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-xs font-bold text-slate-900">
                          ₹{Number(product.retail_price || 0).toLocaleString("en-IN")}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${stockClass(stock, threshold)}`}
                        >
                          Stock: {stock <= 0 ? "Out" : stock}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          HSN: {String(product.hsn_code ?? "").trim() || "-"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {renderProductControls(product)}

                  {hasAnyAction && (
                    <div className="mt-3 flex items-center justify-end border-t border-slate-100 pt-3">
                      {renderActions(product, true)}
                    </div>
                  )}
                </article>
              );
            })}
      </div>

      {/* Pagination */}
      {totalEntries > 0 && (
        <div className="border-t border-[#DCE6F2] bg-[#F8FBFF] px-3 py-3 sm:px-5">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-center text-[12px] text-slate-600 sm:text-left">
              Showing <span className="font-bold text-slate-900">{startEntry}</span> to{" "}
              <span className="font-bold text-slate-900">{endEntry}</span> of{" "}
              <span className="font-bold text-slate-900">
                {totalEntries.toLocaleString("en-IN")}
              </span>{" "}
              entries
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage <= 1 || loading}
                onClick={() => onPageChange(currentPage - 1)}
                aria-label="Previous page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-35"
              >
                <FiChevronLeft size={17} />
              </button>
              {paginationPages.map((page) => (
                <button
                  key={page}
                  type="button"
                  disabled={loading}
                  onClick={() => onPageChange(page)}
                  className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[12px] font-bold ${
                    currentPage === page
                      ? "bg-[#2D6FE8] text-white"
                      : "border border-transparent text-slate-700 hover:bg-blue-50"
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={currentPage >= safeTotalPages || loading}
                onClick={() => onPageChange(currentPage + 1)}
                aria-label="Next page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-35"
              >
                <FiChevronRight size={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image zoom modal */}
      <GlobalModal
        isOpen={Boolean(zoomedImage)}
        onClose={() => setZoomedImage(null)}
        closeOnOverlayClick
        className="!max-h-[90vh] !max-w-[90vw] !bg-transparent !shadow-none"
      >
        {zoomedImage && (
          <div className="relative flex items-center justify-center">
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              aria-label="Close image preview"
              className="absolute -right-2 -top-12 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white"
            >
              <FiX size={20} />
            </button>
            <div className="absolute -top-11 left-0 max-w-[75%] rounded-lg bg-black/60 px-3 py-2">
              <p className="truncate text-xs font-semibold text-white">
                {zoomedImage.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="cursor-zoom-out"
            >
              <img
                src={zoomedImage.url}
                alt={zoomedImage.name}
                className="max-h-[78vh] max-w-[82vw] rounded-xl object-contain shadow-2xl"
              />
            </button>
          </div>
        )}
      </GlobalModal>
    </>
  );
};

export default ProductTable;