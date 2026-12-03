import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes as Switch } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { AppTheme } from "./ui/theme";
import { Shell } from "./ui/Shell";
import { Mark } from "./ui/Mark";
import { Landing } from "./pages/Landing";
import { Skeleton } from "@astryxdesign/core/Skeleton";

// The landing page ships in the first bundle; every other page loads when it is first opened.
const Watch = lazy(() => import("./pages/Watch").then((m) => ({ default: m.Watch })));
const Routes = lazy(() => import("./pages/Routes").then((m) => ({ default: m.Routes })));
const Species = lazy(() => import("./pages/Species").then((m) => ({ default: m.Species })));
const Scorecard = lazy(() => import("./pages/Scorecard").then((m) => ({ default: m.Scorecard })));
const Engine = lazy(() => import("./pages/Engine").then((m) => ({ default: m.Engine })));
const Ask = lazy(() => import("./pages/Ask").then((m) => ({ default: m.Ask })));

function PageFallback() {
  return <div className="wrap" style={{ paddingBlock: 48 }} role="status" aria-label="Loading the page"><Skeleton height={320} /></div>;
}

function NotFound() {
  return (
    <section className="wrap" style={{ display: "grid", justifyItems: "start", gap: 20, paddingBlock: "clamp(72px, 12vw, 160px)" }}>
      <Mark size={72} play="loop" />
      <h1 className="sign page-title">Nothing stowed away here</h1>
      <p className="lede">This page doesn't exist. The species you're looking for might be on the watch list.</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Button variant="primary" label="Open the watch list" href="/watch" />
        <Button label="Go to the start" href="/" />
      </div>
    </section>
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
            <Route path="/ask" element={<Ask />} />
            <Route path="*" element={<NotFound />} />
            </Switch>
          </Suspense>
        </Shell>
      </AppTheme>
    </BrowserRouter>
  );
}
