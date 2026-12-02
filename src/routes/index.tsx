import { lazy, Suspense } from "react";
import { PageLoading } from "@/shared/ui/PageLoading";
import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";
import ScrollToTop from "../ScrollToTop";
import RouteError from "@/pages/RouteError";
import { PortalGuard, RoutePermissionGuard, PortalNotFound } from '@/auth/PortalGuard';
import { portalAllowsRoute, type PortalType } from '@/config/portalPolicy';
import type { RouteObject } from 'react-router-dom';


const Login = lazy(() => import("../pages/User/Login"));
const MainLayout = lazy(() => import("../components/layout/MainLayout"));

const ForgotPassword = lazy(() => import("@/pages/User/ForgotPassword"));
const OTPVerification = lazy(() => import("@/pages/User/OTPVerification"));
const ResetPassword = lazy(() => import("@/pages/User/ResetPassword"));

const Dashboard = lazy(() => import("@/pages/dashboard/dashboard"));
const Taxcategories = lazy(() => import("@/pages/Inventory/categories/Taxcategories"));
const Notifications = lazy(() => import("@/pages/Notification/Notifications"));
const UserManagement = lazy(() => import("@/pages/User/UserManagement"));
const Subscribers = lazy(() => import("@/pages/Subscribers/Subscribers"));
const Contact = lazy(() => import("@/pages/Contact/contact"));
const Coupons = lazy(() => import("@/pages/Coupons/coupons"));
const RoleManagement = lazy(() => import("@/pages/Rolemanagement/RoleManagement"));
const AdminManagement = lazy(() => import("@/pages/Rolemanagement/AdminManagement"));

const HeaderManagement = lazy(() => import("@/pages/Cms/HeaderManagement"));
const FooterManagement = lazy(() => import("@/pages/Cms/FooterManagement"));
const GrowthSteps = lazy(() => import("@/pages/Cms/GrowthSteps"));
const ContentsManagement = lazy(() => import("@/pages/Cms/ContentsManagement"));
const AttributesManagement = lazy(() => import("@/pages/AttributesManagement/AttributesManagement"));

const Payout = lazy(() => import("@/pages/PaymentManagement/Payout"));
const Payment = lazy(() => import("@/pages/PaymentManagement/Payment"));

const UpdateProfile = lazy(() => import("@/pages/User/UpdateProfile"));
const ChangePassword = lazy(() => import("@/pages/User/ChangePassword"));

const BrandsManagement = lazy(() => import("@/pages/Cms/BrandsManagement"));
const CreditNotes = lazy(() => import("@/pages/CreditNotes/CreditNotes"));
const ReelsManagement = lazy(() => import("@/pages/ReelsManagement/ReelsManagement"));
const SubCategories = lazy(() => import("@/pages/Inventory/SubCategories"));


const TestimonialsManagement = lazy(() => import("@/pages/Cms/TestimonialsManagement"));
const CancelRefund = lazy(() => import("@/pages/Fiance/CancelRefund"));
const BuyBack = lazy(() => import("@/pages/Fiance/BuyBack"));
const CoolOff = lazy(() => import("@/pages/Fiance/CoolOff"));

const FAQManagement = lazy(() => import("@/pages/Cms/FAQManagement"));
const SettingsManagement = lazy(() => import("@/pages/SettingsManagement"));
const NotificationTemplates = lazy(() => import("@/pages/Cms/NotificationTemplates"));
const SectionManagement = lazy(() => import("@/pages/Cms/SectionManagement"));
const LandingPageManagement = lazy(() => import("@/pages/Cms/LandingPageManagement"));

const Addwarehouse = lazy(() => import("@/pages/Warehouse/Addwarehouse"));
const Productsaasignment = lazy(() => import("@/pages/Warehouse/Productsaasignment"));
const WarehouseProducts = lazy(() => import("@/pages/Warehouse/WarehouseProducts"));
const Inventorywarehouse = lazy(() => import("@/pages/Warehouse/Inventorywarehouse"));
const SalesReport = lazy(() => import("@/pages/SalesReport/SalesReport"));
const Orders = lazy(() => import("@/pages/orders/Orders"));
const Addcategories = lazy(() => import("@/pages/Inventory/categories"));
const Products = lazy(() => import("@/pages/Inventory/product"));
const Stock = lazy(() => import("@/pages/Inventory/Stock"));
const ReturnRefund = lazy(() => import("@/pages/Fiance/ReturnRefund"));
const ReviewsModeration = lazy(() => import("@/pages/ReviewsModeration"));
const CorrectionRequests = lazy(() => import("@/components/corrections/CorrectionRequests"));
const IgniteExports = lazy(() => import("@/components/IgniteExports/IgniteExports"));
const IndiaPostDispatchPage = lazy(() => import("@/pages/orders/IndiaPostDispatchPage"));
const CommissionCalendar = lazy(() => import("@/pages/Commission/CommissionCalendar"));
const DeliveryReport = lazy(() => import("@/pages/Report/DeliveryReport"));
const SalesReportproducts = lazy(() => import("@/pages/Report/SalesReportproducts"));
const ReturnsArticleReport = lazy(() => import("@/pages/Report/ReturnsArticleReport"));
const ProductSalesReport = lazy(() => import("@/pages/SalesReport/ProductSalesReport"));
const CategorySalesReport = lazy(() => import("@/pages/SalesReport/CategorySalesReport"));
const FinanceReport = lazy(() => import("@/pages/Report/FinanceReport"));
const HsnReport = lazy(() => import("@/pages/Warehouse/HsnReport"));
const StatewiseReport = lazy(() => import("@/pages/Warehouse/StatewiseReport"));



const loadPage = (element: React.ReactNode) => <Suspense fallback={<PageLoading />}>{element}</Suspense>;

const ScrollLayout = () => <><ScrollToTop /><Outlet /></>;

// All original protected pages retained, plus the legacy warehouse menu alias.
const pageCatalog = [
  { path: "dashboard", element: <Dashboard /> },
  { path: "orders", element: <Orders /> },
  { path: "orders/:orderReference/dispatch", element: <IndiaPostDispatchPage /> },
  { path: "inventory/categories", element: <Addcategories /> },
  { path: "inventory/tax-categories", element: <Taxcategories /> },
  { path: "inventory/AttributesManagement", element: <AttributesManagement /> },
  { path: "inventory/SubCategories", element: <SubCategories /> },
  { path: "inventory/products", element: <Products /> },
  { path: "inventory/stock", element: <Stock /> },
  { path: "return-refund", element: <ReturnRefund /> },
  { path: "reviews", element: <ReviewsModeration /> },
  { path: "UserManagement", element: <UserManagement /> },
  { path: "IgniteExports", element: <IgniteExports /> },
  { path: "CorrectionRequests", element: <CorrectionRequests /> },
  { path: "Notifications", element: <Notifications /> },
  { path: "Subscribers", element: <Subscribers /> },
  { path: "Payout", element: <Payout /> },
  { path: "Payment", element: <Payment /> },
  { path: "Contact", element: <Contact /> },
  { path: "Coupons", element: <Coupons /> },
  { path: "sales/report", element: <SalesReportproducts /> },
  { path: "delivery-report", element: <DeliveryReport /> },
  { path: "returns-report", element: <ReturnsArticleReport /> },
  { path: "RoleManagement/role", element: <RoleManagement /> },
  { path: "RoleManagement/addmember", element: <AdminManagement /> },
  { path: "Addwarehouse", element: <Addwarehouse /> },
  { path: "Productsaasignment", element: <Productsaasignment /> },
  { path: "warehouse/products", element: <WarehouseProducts /> },
  { path: "warehouse/inventory", element: <Inventorywarehouse /> },
  { path: "cms/header", element: <HeaderManagement /> },
  { path: "cms/footer", element: <FooterManagement /> },
  { path: "cms/growth", element: <GrowthSteps /> },
  { path: "cms/content", element: <ContentsManagement /> },
  { path: "cms/brands", element: <BrandsManagement /> },
  { path: "cms/ReelsManagement", element: <ReelsManagement /> },
  { path: "cms/FAQManagement", element: <FAQManagement /> },
  { path: "cms/TestimonialsManagement", element: <TestimonialsManagement /> },
  { path: "cms/NotificationTemplates", element: <NotificationTemplates /> },
  { path: "cms/SectionManagement", element: <SectionManagement /> },
  { path: "cms/LandingPageManagement", element: <LandingPageManagement /> },
  { path: "CreditNotes", element: <CreditNotes /> },
  { path: "UpdateProfile", element: <UpdateProfile /> },
  { path: "ChangePassword", element: <ChangePassword /> },
  { path: "Fiance/CoolOff", element: <CoolOff /> },
  { path: "Fiance/BuyBack", element: <BuyBack /> },
  { path: "Fiance/CancelRefund", element: <CancelRefund /> },
  { path: "Fiance/CommissionCalendar", element: <CommissionCalendar /> },
  { path: "Fiance/FinanceReport", element: <FinanceReport /> },
  { path: "sales-analytics", element: <SalesReport /> },
  { path: "product-sales-report", element: <ProductSalesReport /> },
  { path: "category-sales-report", element: <CategorySalesReport /> },
  { path: "SettingsManagement", element: <SettingsManagement /> },
  { path: "finance/hsn-report", element: <HsnReport /> },
  { path: "finance/statewise-report", element: <StatewiseReport /> },
  { path: "warehouse/orders", element: <Orders />, permissionPath: "/orders" },
];

export function createPortalRouter(portal: PortalType) {
  const pages: RouteObject[] = pageCatalog
    .filter(page => !(portal === 'support' && page.path === 'warehouse/orders') && portalAllowsRoute(portal, page.permissionPath ?? page.path))
    .map(page => ({ path: page.path, element: <RoutePermissionGuard path={page.path}>{loadPage(portal === 'finance' && page.path === 'return-refund' ? <CoolOff /> : page.element)}</RoutePermissionGuard> }));
  return createBrowserRouter([
    { path: '/login', errorElement: <RouteError />, element: loadPage(<Login />) },
    { path: '/forgot-password', errorElement: <RouteError />, element: loadPage(<ForgotPassword />) },
    { path: '/otp-verification', errorElement: <RouteError />, element: loadPage(<OTPVerification />) },
    { path: '/reset-password', errorElement: <RouteError />, element: loadPage(<ResetPassword />) },
    { path: '/', element: <PortalGuard />, errorElement: <RouteError />, children: [
      { element: <ScrollLayout />, children: [
        { element: loadPage(<MainLayout />), children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          ...pages,
          { path: '*', element: <PortalNotFound /> },
        ] },
      ] },
    ] },
  ], { basename: '/' });
}
