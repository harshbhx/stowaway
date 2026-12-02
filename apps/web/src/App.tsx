import { BrowserRouter, Link, Route, Routes as Switch } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { Landing } from "./pages/Landing";
import { Watch } from "./pages/Watch";
import { Routes } from "./pages/Routes";
import { Scorecard } from "./pages/Scorecard";
import { Engine } from "./pages/Engine";

function NotFound() {
  return (
    <div className="wrap stack gap-16" style={{ paddingTop: 96, alignItems: "flex-start" }}>
      <img src="/brand/gif/mark-peek.gif" alt="" width={120} height={120} style={{ borderRadius: 24 }} />
      <h1>Nothing stowed away here.</h1>
      <p className="muted">This page doesn't exist. The species you're looking for might be on the watch list.</p>
      <Link className="btn btn-primary" to="/watch">Open the watch list</Link>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Switch>
          <Route path="/" element={<Landing />} />
          <Route path="/watch" element={<Watch />} />
          <Route path="/routes" element={<Routes />} />
          <Route path="/scorecard" element={<Scorecard />} />
          <Route path="/engine" element={<Engine />} />
          <Route path="*" element={<NotFound />} />
        </Switch>
      </AppShell>
    </BrowserRouter>
  );
}
