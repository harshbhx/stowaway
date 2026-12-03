import { BrowserRouter, Route, Routes as Switch } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AppTheme } from "./ui/theme";
import { Shell } from "./ui/Shell";
import { Landing } from "./pages/Landing";
import { Watch } from "./pages/Watch";
import { Routes } from "./pages/Routes";
import { Species } from "./pages/Species";
import { Scorecard } from "./pages/Scorecard";
import { Engine } from "./pages/Engine";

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
          <Switch>
            <Route path="/" element={<Landing />} />
            <Route path="/watch" element={<Watch />} />
            <Route path="/species" element={<Species />} />
            <Route path="/routes" element={<Routes />} />
            <Route path="/scorecard" element={<Scorecard />} />
            <Route path="/engine" element={<Engine />} />
            <Route path="*" element={<NotFound />} />
          </Switch>
        </Shell>
      </AppTheme>
    </BrowserRouter>
  );
}
