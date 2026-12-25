import { useEffect, useState } from "react";
import { Switch, Route, Router as WouterRouter, Redirect, useParams, useLocation } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { findAdminChild } from "./lib/admin-nav";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Login from "./pages/login";
import Register from "./pages/register";
import Dashboard from "./pages/dashboard";
import MyCourses from "./pages/my-courses";
import CourseDetail from "./pages/course-detail";
import CohortReplays from "./pages/cohort-replays";
import StudentNew from "./pages/student-new";
import AdminCourses from "./pages/admin/admin-courses";
import AdminCohorts from "./pages/admin/admin-cohorts";
import MyCohorts from "./pages/my-cohorts";
import Settings from "./pages/settings";
import LessonDetail from "./pages/lesson-detail";
import AssignmentPage from "./pages/assignment";
import MyResults from "./pages/my-results";
import AiChat from "./pages/ai-chat";
import AdminLessons from "./pages/admin/admin-lessons";
import AdminLessonNew from "./pages/admin/admin-lesson-new";
import AdminLessonEdit from "./pages/admin/admin-lesson-edit";
import AdminOrders from "./pages/admin/admin-orders";
import AdminCrowdfunding from "./pages/admin/admin-crowdfunding";
import AdminProducts from "./pages/admin/admin-products";
import AdminEmailTemplates from "./pages/admin/admin-email-templates";
import AdminSalesPages from "./pages/admin/admin-sales-pages";
import AdminAssignments from "./pages/admin/admin-assignments";
import AdminAiTools from "./pages/admin/admin-ai-tools";
import AdminAllTools from "./pages/admin/admin-all-tools";
import AdminSharedTools from "./pages/admin/admin-shared-tools";
import AdminUsers from "./pages/admin/admin-users";
import AdminProgress from "./pages/admin/admin-progress";
import AdminFinance from "./pages/admin/admin-finance";
import AdminInvoices from "./pages/admin/admin-invoices";
import AdminConsultations from "./pages/admin/admin-consultations";
import AdminSubsidy from "./pages/admin/admin-subsidy";
import ConsultationPage from "./pages/consultation";
import SoftwareRecommendations from "./pages/software-recommendations";
import Announcements from "./pages/announcements";
import ResourceDownloads from "./pages/resource-downloads";
import AdminAnnouncements from "./pages/admin/admin-announcements";
import AdminResources from "./pages/admin/admin-resources";
import AdminDigitalProducts from "./pages/admin/admin-digital-products";
import MyDownloads from "./pages/my-downloads";
import AdminPromoCodes from "./pages/admin/admin-promo-codes";
import AdminAgreements from "./pages/admin/admin-agreements";
import AdminShowcase from "./pages/admin/admin-showcase";
import AdminKnowledgeBase from "./pages/admin/admin-knowledge-base";
import AdminNewsletter from "./pages/admin/admin-newsletter";
import AdminNewsletterSubscribers from "./pages/admin/admin-newsletter-subscribers";
import AdminNewsletterCampaigns from "./pages/admin/admin-newsletter-campaigns";
import AdminNewsletterSequences from "./pages/admin/admin-newsletter-sequences";
import AdminDownloadLogs from "./pages/admin/admin-download-logs";
import AdminReferralWithdrawals from "./pages/admin/admin-referral-withdrawals";
import AdminReferralCommissions from "./pages/admin/admin-referral-commissions";
import AdminAiUpgrade from "./pages/admin/admin-ai-upgrade";
import AdminGenerations from "./pages/admin/admin-generations";
import AdminIntegrations from "./pages/admin/admin-integrations";
import ShowcaseWebsites from "./pages/showcase-websites";
import SharedToolsPool from "./pages/shared-tools/pool";
import SharedToolUse from "./pages/shared-tools/use";
import MySharedTools from "./pages/shared-tools/my-tools";
import AIToolsOverview from "./pages/ai-tools/index";
import ToolPage from "./pages/ai-tools/tool-page";
import GenerationHistory from "./pages/ai-tools/history";
import AiTools from "./pages/ai-tools-generators";
import AiVideoTools from "./pages/ai-video-tools";
import AiToolDetail from "./pages/ai-tool-detail";
import PrdGeneratorPage from "./pages/ai-tools/prd-generator";
import CreditTopup from "./pages/credit-topup";
import CreditHistory from "./pages/credit-history";
import ReferralPage from "./pages/referral";
import CheckoutSuccess from "./pages/checkout-success";
import CheckoutCancel from "./pages/checkout-cancel";
import UpgradePage from "./pages/upgrade";
import UpgradeSuccess from "./pages/upgrade-success";
import FaqPage from "./pages/faq";
import EnterpriseSupport from "./pages/enterprise-support";
import Forum from "./pages/forum";
import ForumPost from "./pages/forum-post";
import ForgotPassword from "./pages/forgot-password";
import ResetPassword from "./pages/reset-password";
import { SidebarLayout } from "./components/layout/sidebar-layout";
import { EasyShell } from "./components/easy/easy-shell";
import { ViewChooser } from "./components/easy/view-chooser";
import { usePortalView } from "./hooks/use-portal-view";
import EasyHome from "./pages/easy/easy-home";
import EasyCourses from "./pages/easy/easy-courses";
import EasyLesson from "./pages/easy/easy-lesson";
import EasyMe from "./pages/easy/easy-me";
import ClassDates from "./pages/easy/class-dates";
import AskTeacher from "./pages/easy/ask-teacher";
import { LangProvider } from "./lib/i18n";
import { AlertCircle } from "lucide-react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function NotFound() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background text-center p-4">
      <div className="w-16 h-16 bg-destructive/10 text-destructive rounded-2xl flex items-center justify-center mb-6">
        <AlertCircle className="w-8 h-8" />
      </div>
      <h1 className="text-3xl font-display font-bold text-foreground mb-2">找不到頁面</h1>
      <p className="text-muted-foreground mb-8">您尋找的頁面不存在或已被移除。</p>
      <a href="/dashboard" className="px-6 py-3 rounded-xl bg-primary text-white font-medium hover:bg-primary/90 transition-colors">
        返回首頁
      </a>
    </div>
  );
}

// Pages with their own 簡易版 layout. Any other student page is shown as it is, enlarged, inside EasyShell.
const EASY_PAGES: Record<string, React.ComponentType> = {
  "/dashboard": EasyHome, "/my-courses": EasyCourses, "/settings": EasyMe,
  "/class-dates": ClassDates, "/ask": AskTeacher,
};

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { data: me, isLoading } = useGetMe();
  const [location] = useLocation();
  const { view } = usePortalView();
  // Coming back from a course purchase, the regular page confirms that access has arrived. That page removes
  // ?upsell= at once, so remember it until the student goes somewhere else.
  const [purchasePath, setPurchasePath] = useState(() => new URLSearchParams(window.location.search).has("upsell") ? location : null);
  useEffect(() => { if (purchasePath && purchasePath !== location) setPurchasePath(null); }, [purchasePath, location]);
  const hit = findAdminChild(location);
  const isStaff = me?.role === "admin" || me?.role === "sub_admin";
  // Admin pages outside /admin (e.g. /student-new) are listed in ADMIN_NAV and get the same checks.
  const isAdminPage = location.startsWith("/admin") || !!hit;
  const forbidden = isAdminPage && me && (!isStaff ||
    (hit && !hit.child.roles.includes(me.role as "admin" | "sub_admin")));
  if (view && !isAdminPage) {
    const purchaseReturn = purchasePath === location;
    if (view.mode === null && !purchaseReturn && (location === "/dashboard" || location === "/my-courses")) return <ViewChooser />;
    if (view.mode === "easy") {
      const EasyPage = purchaseReturn ? undefined : location.startsWith("/lessons/") ? EasyLesson : EASY_PAGES[location];
      return <EasyShell size={view.size} easyPage={!!EasyPage}>{EasyPage ? <EasyPage /> : <Component />}</EasyShell>;
    }
  }
  return (
    <SidebarLayout>
      {isLoading ? <p role="status">讀取權限中…</p> : forbidden ?
        <div role="alert" className="rounded-xl border p-6"><h1 className="text-xl font-bold">沒有權限</h1><p>此功能僅開放給管理員。</p></div> : <Component />}
    </SidebarLayout>
  );
}

function ToolPageWrapper() {
  const params = useParams<{ toolId: string }>();
  return <ToolPage toolId={params.toolId ?? ""} />;
}

function LegacyServicesRedirect() {
  const search = new URLSearchParams(window.location.search);
  search.set("tab", "addons");
  // Preserve the Stripe capability token. ConsultationPage uses it only with
  // the server-side status endpoint; this redirect never treats a query
  // parameter as proof of payment.
  return <Redirect to={`/consultation?${search.toString()}`} />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/register" component={Register} />
      
      <Route path="/dashboard">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/my-courses">
        <ProtectedRoute component={MyCourses} />
      </Route>
      <Route path="/courses/:slug">
        <ProtectedRoute component={CourseDetail} />
      </Route>
      <Route path="/cohort-replays/:cohortId">
        <ProtectedRoute component={CohortReplays} />
      </Route>
      <Route path="/lessons/:slug">
        <ProtectedRoute component={LessonDetail} />
      </Route>
      <Route path="/assignments/:lessonId">
        <ProtectedRoute component={AssignmentPage} />
      </Route>
      <Route path="/results">
        <ProtectedRoute component={MyResults} />
      </Route>
      <Route path="/ai-chat">
        <ProtectedRoute component={AiChat} />
      </Route>
      <Route path="/tools/:toolId">
        <ProtectedRoute component={AiToolDetail} />
      </Route>
      <Route path="/ai-video-tools">
        <ProtectedRoute component={AiVideoTools} />
      </Route>
      <Route path="/tools">
        <ProtectedRoute component={AiTools} />
      </Route>
      <Route path="/consultation">
        <ProtectedRoute component={ConsultationPage} />
      </Route>
      <Route path="/services">
        <ProtectedRoute component={LegacyServicesRedirect} />
      </Route>
      <Route path="/faq">
        <ProtectedRoute component={FaqPage} />
      </Route>
      <Route path="/enterprise-support">
        <ProtectedRoute component={EnterpriseSupport} />
      </Route>
      <Route path="/forum/:id">
        <ProtectedRoute component={ForumPost} />
      </Route>
      <Route path="/forum">
        <ProtectedRoute component={Forum} />
      </Route>
      <Route path="/software">
        <ProtectedRoute component={SoftwareRecommendations} />
      </Route>
      <Route path="/announcements">
        <ProtectedRoute component={Announcements} />
      </Route>
      <Route path="/downloads">
        <ProtectedRoute component={ResourceDownloads} />
      </Route>
      <Route path="/showcase">
        <ProtectedRoute component={ShowcaseWebsites} />
      </Route>
      <Route path="/settings">
        <ProtectedRoute component={Settings} />
      </Route>
      <Route path="/topup">
        <ProtectedRoute component={CreditTopup} />
      </Route>
      <Route path="/credit-history">
        <ProtectedRoute component={CreditHistory} />
      </Route>
      <Route path="/referral">
        <ProtectedRoute component={ReferralPage} />
      </Route>
      <Route path="/admin/lessons/new">
        <ProtectedRoute component={AdminLessonNew} />
      </Route>
      <Route path="/admin/lessons/:id">
        <ProtectedRoute component={AdminLessonEdit} />
      </Route>
      <Route path="/admin/lessons">
        <ProtectedRoute component={AdminLessons} />
      </Route>
      <Route path="/student-new">
        <ProtectedRoute component={StudentNew} />
      </Route>
      <Route path="/admin/courses">
        <ProtectedRoute component={AdminCourses} />
      </Route>
      <Route path="/admin/cohorts">
        <ProtectedRoute component={AdminCohorts} />
      </Route>
      <Route path="/my-cohorts">
        <ProtectedRoute component={MyCohorts} />
      </Route>
      <Route path="/class-dates">
        <ProtectedRoute component={ClassDates} />
      </Route>
      <Route path="/ask">
        <ProtectedRoute component={AskTeacher} />
      </Route>
      <Route path="/my-downloads">
        <ProtectedRoute component={MyDownloads} />
      </Route>
      <Route path="/admin/digital-products">
        <ProtectedRoute component={AdminDigitalProducts} />
      </Route>
      <Route path="/admin/orders">
        <ProtectedRoute component={AdminOrders} />
      </Route>
      <Route path="/admin/crowdfunding">
        <ProtectedRoute component={AdminCrowdfunding} />
      </Route>
      <Route path="/admin/products">
        <ProtectedRoute component={AdminProducts} />
      </Route>
      <Route path="/admin/email-templates">
        <ProtectedRoute component={AdminEmailTemplates} />
      </Route>
      <Route path="/admin/sales-pages">
        <ProtectedRoute component={AdminSalesPages} />
      </Route>
      <Route path="/admin/assignments">
        <ProtectedRoute component={AdminAssignments} />
      </Route>
      <Route path="/admin/ai-tools">
        <ProtectedRoute component={AdminAiTools} />
      </Route>
      <Route path="/admin/all-tools">
        <ProtectedRoute component={AdminAllTools} />
      </Route>
      <Route path="/admin/shared-tools">
        <ProtectedRoute component={AdminSharedTools} />
      </Route>
      <Route path="/admin/users">
        <ProtectedRoute component={AdminUsers} />
      </Route>
      <Route path="/admin/progress">
        <ProtectedRoute component={AdminProgress} />
      </Route>
      <Route path="/admin/finance">
        <ProtectedRoute component={AdminFinance} />
      </Route>
      <Route path="/admin/referral-withdrawals">
        <ProtectedRoute component={AdminReferralWithdrawals} />
      </Route>
      <Route path="/admin/referral-commissions">
        <ProtectedRoute component={AdminReferralCommissions} />
      </Route>
      <Route path="/admin/invoices">
        <ProtectedRoute component={AdminInvoices} />
      </Route>
      <Route path="/admin/consultations">
        <ProtectedRoute component={AdminConsultations} />
      </Route>
      <Route path="/admin/subsidy">
        <ProtectedRoute component={AdminSubsidy} />
      </Route>
      <Route path="/admin/announcements">
        <ProtectedRoute component={AdminAnnouncements} />
      </Route>
      <Route path="/admin/resources">
        <ProtectedRoute component={AdminResources} />
      </Route>
      <Route path="/admin/promo-codes">
        <ProtectedRoute component={AdminPromoCodes} />
      </Route>
      <Route path="/admin/download-logs">
        <ProtectedRoute component={AdminDownloadLogs} />
      </Route>
      <Route path="/admin/ai-upgrade">
        <ProtectedRoute component={AdminAiUpgrade} />
      </Route>
      <Route path="/admin/generations">
        <ProtectedRoute component={AdminGenerations} />
      </Route>
      <Route path="/admin/integrations">
        <ProtectedRoute component={AdminIntegrations} />
      </Route>
      <Route path="/admin/agreements">
        <ProtectedRoute component={AdminAgreements} />
      </Route>
      <Route path="/admin/showcase">
        <ProtectedRoute component={AdminShowcase} />
      </Route>
      <Route path="/admin/knowledge-base">
        <ProtectedRoute component={AdminKnowledgeBase} />
      </Route>
      <Route path="/admin/newsletter/subscribers">
        <ProtectedRoute component={AdminNewsletterSubscribers} />
      </Route>
      <Route path="/admin/newsletter/campaigns">
        <ProtectedRoute component={AdminNewsletterCampaigns} />
      </Route>
      <Route path="/admin/newsletter/sequences">
        <ProtectedRoute component={AdminNewsletterSequences} />
      </Route>
      <Route path="/admin/newsletter">
        <ProtectedRoute component={AdminNewsletter} />
      </Route>

      <Route path="/shared-tools/my">
        <ProtectedRoute component={MySharedTools} />
      </Route>
      <Route path="/shared-tools/use/:id">
        <ProtectedRoute component={SharedToolUse} />
      </Route>
      <Route path="/shared-tools">
        <ProtectedRoute component={SharedToolsPool} />
      </Route>

      <Route path="/ai-tools">
        <ProtectedRoute component={AIToolsOverview} />
      </Route>
      <Route path="/ai-tools/history">
        <ProtectedRoute component={GenerationHistory} />
      </Route>
      <Route path="/ai-tools/prd-generator">
        <ProtectedRoute component={PrdGeneratorPage} />
      </Route>
      <Route path="/ai-tools/:toolId">
        <ProtectedRoute component={ToolPageWrapper} />
      </Route>
      <Route path="/checkout/success">
        <ProtectedRoute component={CheckoutSuccess} />
      </Route>
      <Route path="/checkout/cancel">
        <ProtectedRoute component={CheckoutCancel} />
      </Route>
      <Route path="/upgrade/success">
        <ProtectedRoute component={UpgradeSuccess} />
      </Route>
      <Route path="/upgrade">
        <ProtectedRoute component={UpgradePage} />
      </Route>
      
      <Route path="/">
        <Redirect to="/my-courses" />
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <LangProvider>
      <QueryClientProvider client={queryClient}>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
      </QueryClientProvider>
    </LangProvider>
  );
}

export default App;
