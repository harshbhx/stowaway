import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes as Switch } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AppTheme } from "./ui/theme";
import { Shell } from "./ui/Shell";
import { Landing } from "./pages/Landing";
import { Skeleton } from "@astryxdesign/core/Skeleton";

// The landing page ships in the first bundle; every other page loads when it is first opened.
const Watch = lazy(() => import("./pages/Watch").then((m) => ({ default: m.Watch })));
const Routes = lazy(() => import("./pages/Routes").then((m) => ({ default: m.Routes })));
const Species = lazy(() => import("./pages/Species").then((m) => ({ default: m.Species })));
const Scorecard = lazy(() => import("./pages/Scorecard").then((m) => ({ default: m.Scorecard })));
const Engine = lazy(() => import("./pages/Engine").then((m) => ({ default: m.Engine })));

function PageFallback() {
  return <div className="wrap" style={{ paddingBlock: 48 }} role="status" aria-label="Loading the page"><Skeleton height={320} /></div>;
}

function NotFound() {
  return (
    <div className="wrap" style={{ paddingBlock: 96 }}>
      <EmptyState
        headingLevel={1}
        icon={<img src="/brand/gif/mark-peek.gif" alt="" width={112} height={112} style={{ borderRadius: 24 }} />}
        title="Nothing stowed away here"
        description="This page doesn't exist. The species you're looking for might be on the watch list."
        actions={<Button variant="primary" label="Open the watch list" href="/watch" />}
      />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppTheme>
        <Shell>
          <Suspense fallback={<PageFallback />}>
            <Switch>
            <Route path="/" element={<Landing />} />
            <Route path="/watch" element={<Watch />} />
            <Route path="/species" element={<Species />} />
            <Route path="/routes" element={<Routes />} />
            <Route path="/scorecard" element={<Scorecard />} />
            <Route path="/engine" element={<Engine />} />
            <Route path="*" element={<NotFound />} />
            </Switch>
          </Suspense>
        </Shell>
      </AppTheme>
    </BrowserRouter>
  );
}
