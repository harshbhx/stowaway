// App-wide providers: the STOWAWAY theme on Astryx, colour mode, router-aware links and toasts.
import { createContext, forwardRef, useContext, useEffect, useMemo, useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Theme } from "@astryxdesign/core/theme";
import { LinkProvider } from "@astryxdesign/core/Link";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { themes, defaultThemeSlug } from "../astryx-themes";

export type Mode = "dark" | "light";
const ModeContext = createContext<{ mode: Mode; toggle: () => void }>({ mode: "dark", toggle: () => {} });
export const useMode = () => useContext(ModeContext);

/** Paths the single-page app owns. /docs is a separate static site, so it needs a full page load. */
const isInternal = (href: string) => href.startsWith("/") && !href.startsWith("/docs") && !href.startsWith("//");

/** Every Astryx link and link-button renders through this, so in-app links never reload the page. */
const AppLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { href?: string }>(function AppLink({ href = "", ...rest }, ref) {
  if (isInternal(href)) return <RouterLink ref={ref} to={href} {...rest} />;
  return <a ref={ref} href={href} {...rest} />;
});

function initialMode(): Mode {
  try {
    const saved = localStorage.getItem("stowaway-mode");
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* storage blocked: fall through to the default */
  }
  return "dark";
}

export function AppTheme({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.documentElement.style.colorScheme = mode;
    try {
      localStorage.setItem("stowaway-mode", mode);
    } catch {
      /* storage blocked: the choice just won't persist */
    }
  }, [mode]);
  const value = useMemo(() => ({ mode, toggle: () => setMode((m) => (m === "dark" ? "light" : "dark")) }), [mode]);
  return (
    <ModeContext.Provider value={value}>
      <Theme theme={themes[defaultThemeSlug]} mode={mode}>
        <LinkProvider component={AppLink}>
          <ToastViewport position="bottomEnd">{children}</ToastViewport>
        </LinkProvider>
      </Theme>
    </ModeContext.Provider>
  );
}
