import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StickyCtaBar } from "./components/StickyCtaBar";
import { SeminarRegistrationModal } from "./components/SeminarRegistrationModal";
import { LangProvider } from "./lib/i18n";

const Home = lazy(() => import("./pages/Home"));
const Malaysia = lazy(() => import("./pages/Malaysia"));
const Buy = lazy(() => import("./pages/Buy"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const PhysicalClass = lazy(() => import("./pages/PhysicalClass"));
const PhysicalClasses = lazy(() => import("./pages/PhysicalClasses"));
const PhysicalClassesThanks = lazy(() => import("./pages/PhysicalClassesThanks"));
const PhysicalClassRegister = lazy(() => import("./pages/PhysicalClassRegister"));
const StaffCheckout = lazy(() => import("./components/StaffPackageRegister"));
const PhysicalClassStatus = lazy(() => import("./pages/PhysicalClassStatus"));
const Vsl = lazy(() => import("./pages/Vsl"));
const CheckoutSuccess = lazy(() => import("./pages/CheckoutSuccess"));
const ThankYou = lazy(() => import("./pages/ThankYou"));
const ScreenCapture = lazy(() => import("./pages/ScreenCapture"));
const Article = lazy(() => import("./pages/Article"));
const Services = lazy(() => import("./pages/Services"));
const AiUpgrade = lazy(() => import("./pages/AiUpgrade"));
const AiTeam = lazy(() => import("./pages/AiTeam"));
const ReplitCredits = lazy(() => import("./pages/ReplitCredits"));
const AiVideoCourse = lazy(() => import("./pages/AiVideoCourse"));
const AiStarter = lazy(() => import("./pages/AiStarter"));
const AiStarterKidsThanks = lazy(() => import("./pages/AiStarterKidsThanks"));
const AiLiteracyInstructor = lazy(() => import("./pages/AiLiteracyInstructor"));
const CourseCheckout = lazy(() => import("./pages/CourseCheckout"));
const SharedCheckout = lazy(() => import("./pages/SharedCheckout"));
const Global = lazy(() => import("./pages/Global"));
const GlobalCheckout = lazy(() => import("./pages/GlobalCheckout"));
const Showcase = lazy(() => import("./pages/Showcase"));
const SeminarAd = lazy(() => import("./pages/SeminarAd"));
const SeminarOffer = lazy(() => import("./pages/SeminarOffer"));
const Index2 = lazy(() => import("./pages/Index2"));
const Academy = lazy(() => import("./pages/Academy"));
const AiEmployeePack = lazy(() => import("./pages/AiEmployeePack"));
const AiEmployeePackEn = lazy(() => import("./pages/AiEmployeePackEn"));
const DigitalCheckout = lazy(() => import("./pages/DigitalCheckout"));
const DigitalCheckoutSuccess = lazy(() => import("./pages/DigitalCheckout").then((m) => ({ default: m.DigitalCheckoutSuccess })));
const NotFound = lazy(() => import("@/pages/not-found"));

const queryClient = new QueryClient();

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-sm text-muted-foreground">載入中...</p>
      </div>
    </div>
  );
}

/** Leaves this site for a page of the student portal, which is a separate app on the same domain. */
function ToStudentPortal({ path }: { path: string }) {
  useEffect(() => { window.location.replace(`/student-portal${path}${window.location.search}`); }, [path]);
  return <PageLoader />;
}

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        <Route path="/" component={Academy} />
        <Route path="/course/vibecoding" component={Home} />
        <Route path="/globalmysg" component={Malaysia} />
        <Route path="/malaysia">{() => <Redirect to="/globalmysg" />}</Route>
        <Route path="/buy" component={Buy} />
        <Route path="/checkout/success" component={CheckoutSuccess} />
        <Route path="/checkout" component={SharedCheckout} />
        <Route path="/physical-class" component={PhysicalClass} />
        {/* AI 創業家 shares the AI 超級員工 live room; its own thanks content lives under the
            /physical-classes/thanks prefix that the Meta custom conversion matches. Keep before the staff route. */}
        <Route path="/physical-classes/thanks/vibecoding">{() => <PhysicalClassesThanks vibecoding />}</Route>
        <Route path="/physical-classes/thanks/vibecoding/">{() => <PhysicalClassesThanks vibecoding />}</Route>
        <Route path="/physical-classes/thanks">{() => <PhysicalClassesThanks />}</Route>
        <Route path="/physical-classes/thanks/">{() => <PhysicalClassesThanks />}</Route>
        {/* AI 超級員工 is bought on the shared checkout with a class voucher. The older sign-up
            page only remains for the monthly-live notice it shows to existing students. */}
        <Route path="/physical-classes/checkout">
          {() => {
            const query = new URLSearchParams(window.location.search);
            if (query.get("offer") === "monthly-live") return <StaffCheckout />;
            // Keep tracking parameters; a date in an old link is dropped, since the date is now picked after paying.
            for (const key of ["courseSlug", "cohortId", "course", "plan", "cart", "mode"]) query.delete(key);
            const rest = query.toString();
            return <Redirect to={`/checkout?course=ai-staff-gorkbot${rest ? `&${rest}` : ""}`} replace />;
          }}
        </Route>
        <Route path="/physical-classes/register" component={PhysicalClassRegister} />
        <Route path="/physical-classes" component={PhysicalClasses} />
        <Route path="/physical-class/status" component={PhysicalClassStatus} />
        <Route path="/webout" component={CourseCheckout} />
        <Route path="/vsl" component={Vsl} />
        <Route path="/seminar" component={SeminarAd} />
        {/* 說明會限定方案：三張卡片的收單頁，只靠連結進來。 */}
        <Route path="/seminar-offer" component={SeminarOffer} />
        {/* 新建課後台在學員平台裡；只打 /student-new 也帶得過去。 */}
        <Route path="/student-new">{() => <ToStudentPortal path="/student-new" />}</Route>
        <Route path="/index2" component={Index2} />
        <Route path="/academy">
          {() => <Redirect to={`/${window.location.search}${window.location.hash}`} replace />}
        </Route>
        <Route path="/academy/">
          {() => <Redirect to={`/${window.location.search}${window.location.hash}`} replace />}
        </Route>
        <Route path="/thank-you" component={ThankYou} />
        {/* AI 大學幼幼班 in-person seminar (SellCase Event Series, no handoff). Keep before /seminar-thanks/:slug. */}
        <Route path="/seminar-thanks/ai-starter-kids" component={AiStarterKidsThanks} />
        <Route path="/seminar-thanks/ai-starter-kids/" component={AiStarterKidsThanks} />
        <Route path="/seminar-thanks/:slug">{(params) => <PhysicalClassesThanks courseSlug={params.slug} />}</Route>
        <Route path="/services" component={Services} />
        <Route path="/showcase" component={Showcase} />
        <Route path="/ai-upgrade" component={AiUpgrade} />
        <Route path="/ai-team" component={AiTeam} />
        <Route path="/terms" component={Terms} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/capture" component={ScreenCapture} />
        <Route path="/articles/:slug" component={Article} />
        <Route path="/replit-credits" component={ReplitCredits} />
        <Route path="/ai-employee-pack" component={AiEmployeePack} />
        <Route path="/ai-employee-pack-en" component={AiEmployeePackEn} />
        <Route path="/digital/:slug/checkout" component={DigitalCheckout} />
        <Route path="/digital/:slug/success" component={DigitalCheckoutSuccess} />
        <Route path="/course/ai-starter" component={AiStarter} />
        <Route path="/course/ai-literacy-instructor" component={AiLiteracyInstructor} />
        <Route path="/course/ai-video/checkout" component={CourseCheckout} />
        <Route path="/course/:productSlug/checkout" component={CourseCheckout} />
        <Route path="/course/ai-video" component={AiVideoCourse} />
        <Route path="/global/checkout" component={GlobalCheckout} />
        <Route path="/global" component={Global} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function ConditionalRegistrationBar() {
  const [location] = useLocation();
  return location.replace(/\/+$/, "") === "/course/vibecoding" ? <StickyCtaBar /> : null;
}

function ReferralCapture() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) {
      localStorage.setItem("referral_code", ref.toUpperCase().trim());
    }
  }, []);
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LangProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <ReferralCapture />
            <Router />
            <ConditionalRegistrationBar />
            <SeminarRegistrationModal />
          </WouterRouter>
          <Toaster />
        </LangProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
