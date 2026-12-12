import { lazy, Suspense, type ReactNode } from "react";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  type RouteObject,
} from "react-router-dom";

import { PageLoading } from "@/shared/ui/PageLoading";
import ScrollToTop from "../ScrollToTop";
import RouteError from "@/pages/RouteError";

import {
  PortalGuard,
  RoutePermissionGuard,
  PortalNotFound,
} from "@/auth/PortalGuard";

import {
  portalAllowsRoute,
  type PortalType,
} from "@/config/portalPolicy";

// =====================================================
// AUTH PAGES
// =====================================================

const Login = lazy(() => import("../pages/User/Login"));
const ForgotPassword = lazy(() => import("@/pages/User/ForgotPassword"));
const OTPVerification = lazy(() => import("@/pages/User/OTPVerification"));
const ResetPassword = lazy(() => import("@/pages/User/ResetPassword"));

// =====================================================
// LAYOUT
// =====================================================

const MainLayout = lazy(() => import("../components/layout/MainLayout"));

// =====================================================
// DASHBOARD
// =====================================================

const Dashboard = lazy(() => import("@/pages/dashboard/dashboard"));

// =====================================================
// INVENTORY
// =====================================================

const Taxcategories = lazy(
  () => import("@/pages/Inventory/categories/Taxcategories")
);

const Addcategories = lazy(() => import("@/pages/Inventory/categories"));
const SubCategories = lazy(() => import("@/pages/Inventory/SubCategories"));
const Products = lazy(() => import("@/pages/Inventory/product"));
const Stock = lazy(() => import("@/pages/Inventory/Stock"));

const AttributesManagement = lazy(
  () => import("@/pages/AttributesManagement/AttributesManagement")
);

// =====================================================
// USERS
// =====================================================

const KycVerification = lazy(() => import("@/pages/KycVerification/KycVerification"));
const UserManagement = lazy(() => import("@/pages/User/UserManagement"));
const UpdateProfile = lazy(() => import("@/pages/User/UpdateProfile"));
const ChangePassword = lazy(() => import("@/pages/User/ChangePassword"));

// =====================================================
// NOTIFICATIONS
// =====================================================

const Notifications = lazy(
  () => import("@/pages/Notification/Notifications")
);

const NotificationTemplates = lazy(
  () => import("@/pages/Cms/NotificationTemplates")
);

// =====================================================
// OTHER MODULES
// =====================================================

const Subscribers = lazy(() => import("@/pages/Subscribers/Subscribers"));
const Contact = lazy(() => import("@/pages/Contact/contact"));
const Coupons = lazy(() => import("@/pages/Coupons/coupons"));

const RoleManagement = lazy(
  () => import("@/pages/Rolemanagement/RoleManagement")
);

const AdminManagement = lazy(
  () => import("@/pages/Rolemanagement/AdminManagement")
);

// =====================================================
// CMS
// =====================================================

const HeaderManagement = lazy(
  () => import("@/pages/Cms/HeaderManagement")
);

const FooterManagement = lazy(
  () => import("@/pages/Cms/FooterManagement")
);

const GrowthSteps = lazy(() => import("@/pages/Cms/GrowthSteps"));

const ContentsManagement = lazy(
  () => import("@/pages/Cms/ContentsManagement")
);

const BrandsManagement = lazy(
  () => import("@/pages/Cms/BrandsManagement")
);

const ReelsManagement = lazy(
  () => import("@/pages/ReelsManagement/ReelsManagement")
);

const TestimonialsManagement = lazy(
  () => import("@/pages/Cms/TestimonialsManagement")
);

const FAQManagement = lazy(() => import("@/pages/Cms/FAQManagement"));

const SectionManagement = lazy(
  () => import("@/pages/Cms/SectionManagement")
);

const LandingPageManagement = lazy(
  () => import("@/pages/Cms/LandingPageManagement")
);

// =====================================================
// PAYMENT
// =====================================================

const Payout = lazy(
  () => import("@/pages/PaymentManagement/Payout")
);

const Payment = lazy(
  () => import("@/pages/PaymentManagement/Payment")
);

// =====================================================
// FINANCE
// =====================================================

const ReturnRefund = lazy(
  () => import("@/pages/Fiance/ReturnRefund")
);

const CancelRefund = lazy(
  () => import("@/pages/Fiance/CancelRefund")
);

const BuyBack = lazy(
  () => import("@/pages/Fiance/BuyBack")
);

const CreditNotes = lazy(
  () => import("@/pages/CreditNotes/CreditNotes")
);

// =====================================================
// WAREHOUSE
// =====================================================

const Addwarehouse = lazy(
  () => import("@/pages/Warehouse/Addwarehouse")
);

const Productsaasignment = lazy(
  () => import("@/pages/Warehouse/Productsaasignment")
);

const WarehouseProducts = lazy(
  () => import("@/pages/Warehouse/WarehouseProducts")
);

const Inventorywarehouse = lazy(
  () => import("@/pages/Warehouse/Inventorywarehouse")
);

const HsnReport = lazy(
  () => import("@/pages/Warehouse/HsnReport")
);

const StatewiseReport = lazy(
  () => import("@/pages/Warehouse/StatewiseReport")
);

// =====================================================
// ORDERS
// =====================================================

const Orders = lazy(() => import("@/pages/orders/Orders"));

const IndiaPostDispatchPage = lazy(
  () => import("@/pages/orders/IndiaPostDispatchPage")
);

// =====================================================
// REPORTS
// =====================================================

const SalesReport = lazy(
  () => import("@/pages/SalesReport/SalesReport")
);

const DeliveryReport = lazy(
  () => import("@/pages/Report/DeliveryReport")
);

const SalesReportproducts = lazy(
  () => import("@/pages/Report/SalesReportproducts")
);

const ReturnsArticleReport = lazy(
  () => import("@/pages/Report/ReturnsArticleReport")
);

const ProductSalesReport = lazy(
  () => import("@/pages/SalesReport/ProductSalesReport")
);

const CategorySalesReport = lazy(
  () => import("@/pages/SalesReport/CategorySalesReport")
);

const FinanceReport = lazy(
  () => import("@/pages/Report/FinanceReport")
);

// =====================================================
// OTHER
// =====================================================

const ReviewsModeration = lazy(
  () => import("@/pages/ReviewsModeration")
);

const CorrectionRequests = lazy(
  () => import("@/components/corrections/CorrectionRequests")
);

const IgniteExports = lazy(
  () => import("@/components/IgniteExports/IgniteExports")
);

const CommissionCalendar = lazy(
  () => import("@/pages/Commission/CommissionCalendar")
);

const SettingsManagement = lazy(
  () => import("@/pages/SettingsManagement")
);

// =====================================================
// COMMON HELPERS
// =====================================================

const loadPage = (element: ReactNode) => (
  <Suspense fallback={<PageLoading />}>
    {element}
  </Suspense>
);

const ScrollLayout = () => (
  <>
    <ScrollToTop />
    <Outlet />
  </>
);

// =====================================================
// PAGE CATALOG
// =====================================================

type PageCatalogItem = {
  path: string;
  element: ReactNode;
  permissionPath?: string;
};

const pageCatalog: PageCatalogItem[] = [
  // Dashboard
  { path: "dashboard", element: <Dashboard /> },

  // Orders
  { path: "orders", element: <Orders /> },

  {
    path: "orders/:orderReference/dispatch",
    element: <IndiaPostDispatchPage />,
  },

  // Inventory
  { path: "inventory/categories", element: <Addcategories /> },
  { path: "inventory/tax-categories", element: <Taxcategories /> },
  {
    path: "inventory/AttributesManagement",
    element: <AttributesManagement />,
  },
  {
    path: "inventory/SubCategories",
    element: <SubCategories />,
  },
  { path: "inventory/products", element: <Products /> },
  { path: "inventory/stock", element: <Stock /> },

  // Returns & Refunds
  // Admin and Finance both use the same ReturnRefund component.
  {
    path: "return-refund",
    element: <ReturnRefund />,
  },

  // Reviews
  { path: "reviews", element: <ReviewsModeration /> },

  // Users
  { path: "UserManagement", element: <UserManagement /> },
  { path: "KycVerification", element: <KycVerification /> },
  {
    path: "UpdateProfile",
    element: <UpdateProfile />,
  },
  {
    path: "ChangePassword",
    element: <ChangePassword />,
  },

  // Ignite
  {
    path: "IgniteExports",
    element: <IgniteExports />,
  },

  // Corrections
  {
    path: "CorrectionRequests",
    element: <CorrectionRequests />,
  },

  // Notifications
  {
    path: "Notifications",
    element: <Notifications />,
  },

  // Subscribers
  {
    path: "Subscribers",
    element: <Subscribers />,
  },

  // Payment
  { path: "Payout", element: <Payout /> },
  { path: "Payment", element: <Payment /> },

  // Contact & Coupons
  { path: "Contact", element: <Contact /> },
  { path: "Coupons", element: <Coupons /> },

  // Sales and Delivery Reports
  {
    path: "sales/report",
    element: <SalesReportproducts />,
  },
  {
    path: "delivery-report",
    element: <DeliveryReport />,
  },
  {
    path: "returns-report",
    element: <ReturnsArticleReport />,
  },

  // Role Management
  {
    path: "RoleManagement/role",
    element: <RoleManagement />,
  },
  {
    path: "RoleManagement/addmember",
    element: <AdminManagement />,
  },

  // Warehouse
  { path: "Addwarehouse", element: <Addwarehouse /> },
  {
    path: "Productsaasignment",
    element: <Productsaasignment />,
  },
  {
    path: "warehouse/products",
    element: <WarehouseProducts />,
  },
  {
    path: "warehouse/inventory",
    element: <Inventorywarehouse />,
  },

  // CMS
  {
    path: "cms/header",
    element: <HeaderManagement />,
  },
  {
    path: "cms/footer",
    element: <FooterManagement />,
  },
  {
    path: "cms/growth",
    element: <GrowthSteps />,
  },
  {
    path: "cms/content",
    element: <ContentsManagement />,
  },
  {
    path: "cms/brands",
    element: <BrandsManagement />,
  },
  {
    path: "cms/ReelsManagement",
    element: <ReelsManagement />,
  },
  {
    path: "cms/FAQManagement",
    element: <FAQManagement />,
  },
  {
    path: "cms/TestimonialsManagement",
    element: <TestimonialsManagement />,
  },
  {
    path: "cms/NotificationTemplates",
    element: <NotificationTemplates />,
  },
  {
    path: "cms/SectionManagement",
    element: <SectionManagement />,
  },
  {
    path: "cms/LandingPageManagement",
    element: <LandingPageManagement />,
  },

  // Finance
  {
    path: "CreditNotes",
    element: <CreditNotes />,
  },
  {
    path: "Fiance/BuyBack",
    element: <BuyBack />,
  },
  {
    path: "Fiance/CancelRefund",
    element: <CancelRefund />,
  },
  {
    path: "Fiance/CommissionCalendar",
    element: <CommissionCalendar />,
  },
  {
    path: "Fiance/FinanceReport",
    element: <FinanceReport />,
  },

  // Sales
  {
    path: "sales-analytics",
    element: <SalesReport />,
  },
  {
    path: "product-sales-report",
    element: <ProductSalesReport />,
  },
  {
    path: "category-sales-report",
    element: <CategorySalesReport />,
  },

  // Settings
  {
    path: "SettingsManagement",
    element: <SettingsManagement />,
  },

  // Finance reports
  {
    path: "finance/hsn-report",
    element: <HsnReport />,
  },
  {
    path: "finance/statewise-report",
    element: <StatewiseReport />,
  },

  // Legacy warehouse orders alias
  {
    path: "warehouse/orders",
    element: <Orders />,
    permissionPath: "/orders",
  },
];

// =====================================================
// PORTAL ROUTER
// =====================================================

export function createPortalRouter(portal: PortalType) {
  const pages: RouteObject[] = pageCatalog
  .filter(
    (page) =>
      page.path.toLowerCase() !== "fiance/cooloff"
  )
  .map((page) => ({
    path: page.path,
    element: (
      <RoutePermissionGuard
        path={page.permissionPath ?? page.path}
      >
        {loadPage(page.element)}
      </RoutePermissionGuard>
    ),
  }));

  return createBrowserRouter(
    [
      // Authentication routes
      {
        path: "/login",
        errorElement: <RouteError />,
        element: loadPage(<Login />),
      },
      {
        path: "/forgot-password",
        errorElement: <RouteError />,
        element: loadPage(<ForgotPassword />),
      },
      {
        path: "/otp-verification",
        errorElement: <RouteError />,
        element: loadPage(<OTPVerification />),
      },
      {
        path: "/reset-password",
        errorElement: <RouteError />,
        element: loadPage(<ResetPassword />),
      },

      // Protected portal routes
      {
        path: "/",
        element: <PortalGuard />,
        errorElement: <RouteError />,
        children: [
          {
            element: <ScrollLayout />,
            children: [
              {
                element: loadPage(<MainLayout />),
                children: [
                  {
                    index: true,
                    element: (
                      <Navigate
                        to="/dashboard"
                        replace
                      />
                    ),
                  },

                  ...pages,

                  // All unregistered routes, including CoolOff,
                  // will now open this 404 page.
                  {
                    path: "*",
                    element: <PortalNotFound />,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    {
      basename: "/",
    }
  );
}