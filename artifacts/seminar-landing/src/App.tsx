import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { EwebinarFixedBar } from "./components/EwebinarButton";
import { StickyCtaBar } from "./components/StickyCtaBar";
import { LangProvider } from "./lib/i18n";

const Home = lazy(() => import("./pages/Home"));
const Malaysia = lazy(() => import("./pages/Malaysia"));
const Buy = lazy(() => import("./pages/Buy"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Checkout = lazy(() => import("./pages/Checkout"));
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
const CourseCheckout = lazy(() => import("./pages/CourseCheckout"));
const Global = lazy(() => import("./pages/Global"));
const GlobalCheckout = lazy(() => import("./pages/GlobalCheckout"));
const Showcase = lazy(() => import("./pages/Showcase"));
const SeminarAd = lazy(() => import("./pages/SeminarAd"));
const Index2 = lazy(() => import("./pages/Index2"));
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

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/globalmysg" component={Malaysia} />
        <Route path="/malaysia">{() => <Redirect to="/globalmysg" />}</Route>
        <Route path="/buy" component={Buy} />
        <Route path="/checkout/success" component={CheckoutSuccess} />
        <Route path="/checkout">{() => <Checkout />}</Route>
        <Route path="/physical-class" component={PhysicalClass} />
        <Route path="/physical-classes/thanks" component={PhysicalClassesThanks} />
        <Route path="/physical-classes/thanks/" component={PhysicalClassesThanks} />
        <Route path="/physical-classes/checkout" component={StaffCheckout} />
        <Route path="/physical-classes/register" component={PhysicalClassRegister} />
        <Route path="/physical-classes" component={PhysicalClasses} />
        <Route path="/physical-class/status" component={PhysicalClassStatus} />
        <Route path="/webout">{() => <Checkout source="webout" />}</Route>
        <Route path="/vsl" component={Vsl} />
        <Route path="/seminar" component={SeminarAd} />
        <Route path="/index2" component={Index2} />
        <Route path="/thank-you" component={ThankYou} />
        <Route path="/services" component={Services} />
        <Route path="/showcase" component={Showcase} />
        <Route path="/ai-upgrade" component={AiUpgrade} />
        <Route path="/ai-team" component={AiTeam} />
        <Route path="/terms" component={Terms} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/capture" component={ScreenCapture} />
        <Route path="/articles/:slug" component={Article} />
        <Route path="/replit-credits" component={ReplitCredits} />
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

function ConditionalEwebinarBar() {
  const [location] = useLocation();
  // EwebinarFixedBar is always mounted as a controller: it shows the eWebinar
  // widget on allowed pages and forcibly hides it on /vsl, /checkout, the home
  // page, and the other funnel routes (its HIDDEN_PATHS), so the bar stays
  // hidden even after client-side navigation into those pages.
  // On the home page we additionally render our own two-button sticky bar.
  return (
    <>
      <EwebinarFixedBar />
      {location === "/" && <StickyCtaBar />}
    </>
  );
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
            <ConditionalEwebinarBar />
          </WouterRouter>
          <Toaster />
        </LangProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
