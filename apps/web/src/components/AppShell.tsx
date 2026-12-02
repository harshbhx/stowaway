import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Link } from "react-router-dom";
import { EngineChip, Icon } from "./ui";

const REPO = "https://github.com/harshbhx/stowaway";

export function AppShell({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      return (localStorage.getItem("theme") as "dark" | "light") || "dark";
    } catch {
      return "dark";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      /* storage blocked: theme just won't persist */
    }
  }, [theme]);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="shell-header">
        <div className="wrap">
          <Link to="/" className="shell-logo" aria-label="STOWAWAY home">
            <img src={theme === "dark" ? "/brand/logo/lockup-dark.svg" : "/brand/logo/lockup-light.svg"} alt="STOWAWAY" width={182} height={28} />
          </Link>
          <nav className="shell-nav" aria-label="Main">
            <NavLink to="/watch">Watch list</NavLink>
            <NavLink to="/routes">Routes</NavLink>
            <NavLink to="/scorecard">Scorecard</NavLink>
            <NavLink to="/engine">Engine</NavLink>
            <a href="/docs/">Docs</a>
          </nav>
          <div className="shell-tools">
            <EngineChip />
            <button type="button" className="btn btn-ghost icon-btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
              <Icon name={theme === "dark" ? "sun" : "moon"} />
            </button>
          </div>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="shell-footer">
        <div className="wrap">
          <div className="stack gap-8">
            <img src={theme === "dark" ? "/brand/logo/lockup-dark.svg" : "/brand/logo/lockup-light.svg"} alt="STOWAWAY" width={150} height={23} />
            <p>Which invasive species reaches your country next? Built for the Relate by Neo4j Hackathon 2026.</p>
          </div>
          <div className="stack gap-8">
            <span className="label">Data</span>
            <p>First records from <a href="https://doi.org/10.5281/zenodo.18759840">FirstRecords v4.0</a> (Seebens and Renard Truong 2026), CC BY 4.0. Map from Natural Earth.</p>
          </div>
          <div className="stack gap-8">
            <span className="label">Engine</span>
            <p><a href="https://relatedb.ai">Relate</a> 1.5.0, running as WebAssembly in your browser. Nothing you do here leaves this tab.</p>
          </div>
          <div className="stack gap-8">
            <span className="label">Project</span>
            <p><a href={REPO}>Source on GitHub</a> · <a href="/docs/">Docs</a> · <Link to="/scorecard">Scorecard</Link></p>
            <p>Made by Harsh Bhanushali.</p>
          </div>
        </div>
      </footer>
    </>
  );
}
