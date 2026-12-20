import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { Rozgar } from "./views/directions/Rozgar";
import { SeoHubPage } from "./views/directions/seo-pages";
import { ExamSeoPage } from "./views/directions/exam-seo-page";
import { ToolHubPage } from "./views/directions/tool-hub-page";
import { EXAM_PAGES } from "./seo/exam-pages";
import { HUBS } from "./seo/hubs";
import { TOOL_HUBS } from "./seo/tool-hubs";
import { PATH_FOR_TAB, tabFromLegacyParam, type Tab } from "./routes";
import { AD_LAYOUTS } from "./lib/ads";
import { AuthProvider } from "./lib/auth";
import { AuthModal } from "./components/rozgar/AuthModal";
import { PhoneSetupModal } from "./components/rozgar/PhoneSetupModal";
import { ToastHost } from "./components/rozgar/Toast";
import { PrivacyPage } from "./components/rozgar/PrivacyPage";
import { NotFound } from "./components/rozgar/NotFound";
import { AdmitCardPage, JobPage, LifecycleDetailPage } from "./pages/DetailPages";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";

/** `/?tab=admit` and friends forward to the real path, without a reload. */
function HomeRoute() {
  const [params] = useSearchParams();
  const legacyTab = tabFromLegacyParam(params.get("tab"));
  if (legacyTab) return <Navigate to={PATH_FOR_TAB[legacyTab]} replace />;
  return <Rozgar adLayout={AD_LAYOUTS[0]} tab="Latest Jobs" />;
}

function TabRoute({ tab }: { tab: Tab }) {
  return <Rozgar adLayout={AD_LAYOUTS[0]} tab={tab} />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/admit-cards" element={<TabRoute tab="Admit Cards" />} />
      {/* The archived Closed Jobs view was retired; forward old links home. */}
      <Route path="/closed-jobs" element={<Navigate to="/" replace />} />
      <Route path="/admit-cards/:key" element={<AdmitCardPage />} />
      <Route path="/results" element={<TabRoute tab="Results" />} />
      <Route path="/results/:key" element={<LifecycleDetailPage />} />
      <Route path="/answer-keys" element={<TabRoute tab="Answer Keys" />} />
      <Route path="/answer-keys/:key" element={<LifecycleDetailPage />} />
      <Route path="/jobs/:key" element={<JobPage />} />
      <Route path="/eligibility" element={<TabRoute tab="My Eligibility" />} />
      <Route path="/roadmap" element={<TabRoute tab="My Roadmap" />} />
      <Route
        path="/tools/photo-signature-resizer"
        element={<TabRoute tab="Photo & Signature" />}
      />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      {HUBS.map((hub) => (
        <Route key={hub.path} path={hub.path} element={<SeoHubPage path={hub.path} />} />
      ))}
      {TOOL_HUBS.map((hub) => (
        <Route key={hub.path} path={hub.path} element={<ToolHubPage path={hub.path} />} />
      ))}
      {EXAM_PAGES.map((page) => (
        <Route key={page.path} path={page.path} element={<ExamSeoPage path={page.path} />} />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

/** Everything inside the router. Shared by the browser entry and SSR entry. */
export function AppContent() {
  return (
    <>
      <div className="min-h-screen bg-paper">
        <AppRoutes />
      </div>
      <AuthModal />
      <PhoneSetupModal />
      <ToastHost />
    </>
  );
}

/** Rozgar — government job portal. Free tier: house ads + labelled sponsored placements. */
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
