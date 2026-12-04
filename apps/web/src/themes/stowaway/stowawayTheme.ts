// The STOWAWAY theme for Astryx (Meta's open-source design system). Version 4, "Night watch".
// The discipline is Linear's (getdesign.md/linear.app/design-md): a near-black canvas and a four-step surface
// ladder, hairline borders instead of shadows, one lavender accent used sparingly, green only for an outcome.
// Brand colours come from brand/tokens.json through brand.generated.ts. Every pair below is measured:
// see DESIGN.md, "Colour", and src/themes/stowaway/contrast.test.ts.
//
// Build after every edit:  pnpm theme   (astryx theme build, then astryx theme add)
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';
import {brand} from './brand.generated';

const c = brand.color;

// Display type: the brand's headline scale, so <Heading type="display-n"> is the only way a headline is set.
// 1 is the start page's question and a site page's name, 2 a section of the site, 3 an app page's name.
// Fluid sizes, so phones need no second scale (the neutral theme's touch-screen type scale is overridden below).
const DISPLAY = {
  '--text-display-1-size': 'clamp(36px, 4vw, 56px)',
  '--text-display-1-weight': 'var(--font-weight-semibold)',
  '--text-display-1-leading': '1.05',
  '--text-display-2-size': 'clamp(28px, 3.2vw, 40px)',
  '--text-display-2-weight': 'var(--font-weight-semibold)',
  '--text-display-2-leading': '1.12',
  '--text-display-3-size': 'clamp(24px, 2.4vw, 32px)',
  '--text-display-3-weight': 'var(--font-weight-semibold)',
  '--text-display-3-leading': '1.15',
};
const sans = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const stowawayTheme = defineTheme({
  name: 'stowaway',
  // Lucide icons and component defaults come from the neutral theme; colour, type and shape are ours.
  extends: neutralTheme,

  typography: {
    scale: {base: 15, ratio: 1.2},
    body: {family: brand.font.text, fallbacks: sans},
    heading: {family: brand.font.display, fallbacks: sans, weight: 'semibold'},
    code: {family: brand.font.mono, fallbacks: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'},
  },
  radius: {base: 6, multiplier: 1},
  motion: {fast: 120, medium: 200, slow: 400, ratio: 0.75},

  tokens: {
    // [light, dark]. Dark is the default and the design; light is the same system inverted.
    '--color-background-body': [c.paper, c.canvas],
    '--color-background-surface': [c.paper1, c.surface1],
    '--color-background-card': [c.paper1, c.surface1],
    '--color-background-popover': [c.paper, c.surface2],
    '--color-background-muted': ['#0F10110A', '#FFFFFF08'],
    '--color-background-inverted': [c.paperInk, c.ink],
    '--color-syntax-background': [c.paper2, c.surface3],

    '--color-text-primary': [c.paperInk, c.ink],
    '--color-text-secondary': [c.paperSubtle, c.inkSubtle],
    '--color-text-disabled': ['#A0A4AB', c.inkTertiary],
    '--color-icon-primary': [c.paperInk, c.ink],
    '--color-icon-secondary': [c.paperSubtle, c.inkSubtle],
    '--color-icon-disabled': ['#A0A4AB', c.inkTertiary],

    // Lavender: the one accent. The primary action, focus, the selected row and the forecast itself.
    '--color-accent': [c.accent, c.accent],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
    '--color-accent-muted': ['#5E6AD21F', '#5E6AD22E'],
    '--color-text-accent': ['#4E57BF', c.accentHover],
    '--color-icon-accent': [c.accent, c.accentHover],
    '--focus-outline-color': 'var(--color-accent)',

    '--color-border': [c.paperLine, c.hairline],
    '--color-border-emphasized': ['#8C9098', '#62666D'],
    '--color-skeleton': [c.paper2, c.surface3],
    '--color-track': [c.paperLine, c.hairlineStrong],
    '--color-neutral': ['#0F10110F', '#FFFFFF14'],
    '--color-overlay-hover': ['#0F10110A', '#FFFFFF0A'],
    '--color-overlay-pressed': ['#0F101114', '#FFFFFF14'],

    // Green: it happened. A species arrived, a test passed.
    '--color-success': [c.arrivedInk, c.arrivedInk],
    '--color-on-success': ['#FFFFFF', '#FFFFFF'],
    '--color-success-muted': ['#1C7A4A1A', '#4CC38A1F'],
    '--color-on-success-muted': ['#145C37', '#8FE0B7'],
    '--color-text-green': ['#145C37', c.arrived],
    '--color-icon-green': [c.arrivedInk, c.arrived],
    '--color-border-green': [c.arrivedInk, c.arrived],
    '--color-background-green': ['#1C7A4A1A', '#4CC38A1F'],

    // Yellow: read this before you trust the number.
    '--color-warning': [c.caution, c.caution],
    '--color-on-warning': [c.paperInk, c.paperInk],
    '--color-warning-muted': ['#F2C94C38', '#F2C94C1F'],
    '--color-on-warning-muted': ['#5C4100', '#F5D77E'],
    '--color-text-yellow': ['#6B4C00', c.caution],
    '--color-icon-yellow': [c.cautionInk, c.caution],
    '--color-border-yellow': [c.cautionInk, c.caution],
    '--color-background-yellow': ['#F2C94C38', '#F2C94C1F'],

    // Info stays in the accent's family instead of a second bright hue.
    '--color-info': [c.accent, c.accent],
    '--color-on-info': ['#FFFFFF', '#FFFFFF'],
    '--color-info-muted': ['#5E6AD214', '#5E6AD224'],
    '--color-on-info-muted': ['#363E99', '#C5CAFF'],
    '--color-text-blue': ['#363E99', '#B4BAFF'],
    '--color-icon-blue': [c.accent, c.accentHover],
    '--color-border-blue': [c.accent, c.accentHover],
    '--color-background-blue': ['#5E6AD214', '#5E6AD224'],

    ...DISPLAY,

    '--color-error': [c.danger, c.danger],
    '--color-error-muted': ['#EB57571A', '#EB575726'],
    '--color-text-red': ['#B42323', '#FF8A8A'],
  },

  adaptations: {
    rules: [{when: {pointer: 'coarse'}, value: {tokens: DISPLAY}}],
  },

  components: {
    heading: {base: {letterSpacing: '-0.02em'}},
    button: {base: {fontWeight: 'var(--font-weight-medium)'}},
  },
});
