import { lazy, Suspense, useEffect, useState, type JSX } from "react";
import { BrowserRouter, Navigate, useLocation, Route, Routes as Switch, useParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { AppTheme } from "./ui/theme";
import { AppFrame, SiteShell } from "./ui/Shell";
import { Pip } from "./ui/pip/Pip";
import { Booted } from "./lib/boot";
import { HomePlaceProvider } from "./lib/place";
import { TODAY } from "./lib/lists";
import { listPath } from "./lib/share-page";
import { Landing } from "./pages/Landing";
import { preloadPagesWith } from "./lib/warm";

// The start page ships in the first bundle; every other page loads when it is first opened, or before: once the
// first page has shown its answer, the sidebar's pages are fetched in idle time (lib/warm.ts), and a page whose
// code is already here draws at once, without its outline.
const loaders: (() => Promise<unknown>)[] = [];
const page = <K extends string>(load: () => Promise<Record<K, () => JSX.Element>>, name: K) => {
  let got: Record<K, () => JSX.Element> | null = null;
  const fetchCode = () => load().then((m) => (got = m));
  loaders.push(fetchCode);
  const Lazy = lazy(() => fetchCode().then((m) => ({ default: m[name] as () => JSX.Element })));
  return function Page() {
    // chosen once per mount, so a page never swaps from one to the other (which would mount it again)
    const [Shown] = useState(() => (got?.[name] as (() => JSX.Element) | undefined) ?? Lazy);
    return <Shown />;
  };
};
const Dashboard = page(() => import("./pages/Dashboard"), "Dashboard");
const MapPage = page(() => import("./pages/MapPage"), "MapPage");
const Watch = page(() => import("./pages/Watch"), "Watch");
const Species = page(() => import("./pages/Species"), "Species");
const Ask = page(() => import("./pages/Ask"), "Ask");
const Shortlist = page(() => import("./pages/Shortlist"), "Shortlist");
const Trail = page(() => import("./pages/Trail"), "Trail");
const Judges = page(() => import("./pages/Judges"), "Judges");
const Scorecard = page(() => import("./pages/Scorecard"), "Scorecard");
const Bulletin = page(() => import("./pages/Bulletin"), "Bulletin");
const Engine = page(() => import("./pages/Engine"), "Engine");
// the app's pages first (the sidebar's order), then the site's
preloadPagesWith(() => loaders.reduce<Promise<unknown>>((p, next) => p.then(next, next), Promise.resolve()));

/** While a page's code loads (the first time it is opened in a visit): the page's own outline, shown only
 *  if the wait is long enough to notice, so a quick load never flashes it. */
function PageFallback() {
  return (
    <div className="page-wait" role="status" aria-label="Loading the page">
      <div className="page-wait-head">
        <Skeleton height={28} width={220} />
        <Skeleton height={14} width="min(560px, 80%)" index={1} />
      </div>
      <div className="page-wait-body">
        <Skeleton height={150} index={2} />
        <div className="page-wait-row"><Skeleton height={200} index={3} /><Skeleton height={200} index={4} /></div>
      </div>
    </div>
  );
}

const TITLES: Record<string, string> = {
  "/judges": "For judges", "/scorecard": "The scorecard", "/engine": "The engine room", "/dashboard": "Overview", "/map": "Map of routes", "/routes": "Map of routes",
  "/watch": "Watch list", "/species": "Follow a species", "/ask": "Ask the agent", "/shortlist": "Shortlist", "/trail": "The agent's trail", "/bulletin": "Watch bulletin",
};
const HOME_TITLE = document.title;
/** Each page names itself in the tab and in history ("Watch list · STOWAWAY"); the start page keeps the full line. */
function PageTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const name = pathname === "/" ? null : TITLES[pathname.replace(/\/$/, "")] ?? (pathname.startsWith("/s/") ? "Watch list" : "Page not found");
    document.title = name ? `${name} · STOWAWAY` : HOME_TITLE;
  }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <section className="wrap not-found">
      <VStack gap={5} hAlign="start">
        <Pip mood="curious" size={112} follow />
        <Heading level={1} type="display-1">Nothing stowed away here</Heading>
        <div className="lede"><Text type="large" color="secondary" weight="normal">This page isn't on any route. The species you're looking for might be on your watch list.</Text></div>
        <HStack gap={2} wrap="wrap">
          <Button variant="primary" label="Open your place" href="/dashboard" />
          <Button label="Go to the start" href="/" />
        </HStack>
      </VStack>
    </section>
  );
}

/** A shared link, /s/<id>. The deployed site serves a static page there (for link previews) that sends
 *  visitors on; this route does the same when the app itself is asked for it (dev, or a stale cache). */
function SharedList() {
  const { id = "" } = useParams();
  return <Navigate to={/^\d+$/.test(id) ? listPath(id, TODAY) : `/watch?place=${encodeURIComponent(id)}`} replace />;
}

// Booted sits beside the page inside its Suspense boundary, so it commits (and the boot layer fades) only once the
// page's code has loaded and the page has rendered.
const lazyPage = (el: JSX.Element) => <Suspense fallback={<PageFallback />}><Booted />{el}</Suspense>;

export function App() {
  return (
    <BrowserRouter>
      <AppTheme>
        <PageTitle />
        <HomePlaceProvider>
          <Switch>
            <Route element={<SiteShell />}>
              <Route path="/" element={<><Booted /><Landing /></>} />
              <Route path="/judges" element={lazyPage(<Judges />)} />
              <Route path="/scorecard" element={lazyPage(<Scorecard />)} />
              <Route path="/engine" element={lazyPage(<Engine />)} />
              <Route path="*" element={<><Booted /><NotFound /></>} />
            </Route>
            {/* the printable bulletin stands outside both frames: no sidebar, no guide, nothing around it on paper */}
            <Route path="/bulletin" element={lazyPage(<Bulletin />)} />
            <Route element={<AppFrame />}>
              <Route path="/dashboard" element={lazyPage(<Dashboard />)} />
              <Route path="/map" element={lazyPage(<MapPage />)} />
              <Route path="/routes" element={lazyPage(<MapPage />)} />
              <Route path="/watch" element={lazyPage(<Watch />)} />
              <Route path="/s/:id" element={<SharedList />} />
              <Route path="/species" element={lazyPage(<Species />)} />
              <Route path="/ask" element={lazyPage(<Ask />)} />
              <Route path="/shortlist" element={lazyPage(<Shortlist />)} />
              <Route path="/trail" element={lazyPage(<Trail />)} />
            </Route>
          </Switch>
        </HomePlaceProvider>
      </AppTheme>
    </BrowserRouter>
  );
}
