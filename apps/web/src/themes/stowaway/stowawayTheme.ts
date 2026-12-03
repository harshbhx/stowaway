// The STOWAWAY theme for Astryx (Meta's open-source design system).
// Brand colours come from brand/tokens.json through brand.generated.ts. Every pair below was measured:
// see DESIGN.md, "Colour", and src/themes/stowaway/contrast.test.ts.
//
// Build after every edit:  pnpm theme   (astryx theme build, then astryx theme add)
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';
import {brand} from './brand.generated';

const c = brand.color;
const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const stowawayTheme = defineTheme({
  name: 'stowaway',
  // Lucide icons and component defaults come from the neutral theme; colour, type and shape are ours.
  extends: neutralTheme,

  typography: {
    scale: {base: 16, ratio: 1.2},
    body: {family: brand.font.text, fallbacks: sans},
    heading: {family: brand.font.text, fallbacks: sans, weight: 'semibold'},
    code: {family: brand.font.mono, fallbacks: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'},
  },
  radius: {base: 4, multiplier: 1},
  motion: {fast: 120, medium: 220, slow: 420, ratio: 0.75},

  tokens: {
    // [light, dark]. Dark is the default: the terminal on the night shift. Light is the morning shift: harbour haze.
    '--color-background-body': [c.mist, c.ink],
    '--color-background-surface': [c.card, c.deck],
    '--color-background-card': [c.card, c.deck],
    '--color-background-popover': [c.card, c.hold],
    '--color-background-muted': ['#0F1B2D0F', '#F4F1EA0F'],
    '--color-background-inverted': [c.ink, c.paper],
    '--color-syntax-background': ['#F1F5F8', '#0B1524'],

    '--color-text-primary': [c.ink, c.paper],
    '--color-text-secondary': [c.slate, c.fog],
    '--color-text-disabled': ['#8D99AB', '#62769A'],
    '--color-icon-primary': [c.ink, c.paper],
    '--color-icon-secondary': [c.slate, c.fog],
    '--color-icon-disabled': ['#8D99AB', '#62769A'],

    // The stamp: the one loud colour. It marks what arrived and the one action that matters.
    '--color-accent': [c.stampInk, c.stamp],
    '--color-on-accent': ['#FFFFFF', c.ink],
    '--color-accent-muted': ['#C2372B24', '#FF6B5E33'],
    // a shade darker than the stamp in light mode, so links also pass on the muted card (paper with an ink wash)
    '--color-text-accent': ['#B02E22', c.stamp],
    '--color-icon-accent': [c.stampInk, c.stamp],
    '--focus-outline-color': 'var(--color-accent)',

    '--color-border': ['#0F1B2D24', '#9DB0C938'],
    '--color-border-emphasized': ['#7A8798', '#5E82B4'],
    '--color-skeleton': ['#D3DCE3', c.rule],
    '--color-track': ['#D3DCE3', c.rule],
    '--color-neutral': ['#0F1B2D1A', '#9DB0C933'],
    '--color-overlay-hover': ['#0F1B2D0D', '#F4F1EA0D'],
    '--color-overlay-pressed': ['#0F1B2D1A', '#F4F1EA1A'],

    // Tide: it happened as forecast.
    '--color-success': [c.tideInk, c.tideInk],
    '--color-on-success': ['#FFFFFF', '#FFFFFF'],
    '--color-success-muted': ['#1E7A5526', '#5FD0A02E'],
    '--color-text-green': ['#175E42', '#8FE3BD'],
    '--color-icon-green': [c.tideInk, c.tide],
    '--color-border-green': [c.tideInk, c.tide],
    '--color-background-green': ['#1E7A5526', '#5FD0A02E'],

    // Amber: read this before you trust the number.
    '--color-warning': [c.amber, c.amber],
    '--color-on-warning': [c.ink, c.ink],
    '--color-warning-muted': ['#E8B45A47', '#E8B45A2E'],
    '--color-text-yellow': ['#6F4700', '#F2CF8E'],
    '--color-icon-yellow': [c.amberInk, c.amber],
    '--color-border-yellow': [c.amberInk, c.amber],
    '--color-background-yellow': ['#E8B45A47', '#E8B45A2E'],

    // Info sits in the brand's own blue-greys instead of a second bright hue.
    '--color-info': ['#335C8E', '#3F6CA6'],
    '--color-on-info': ['#FFFFFF', '#FFFFFF'],
    '--color-info-muted': ['#335C8E1F', '#7FA8DD2E'],
    '--color-text-blue': ['#1F3F69', '#BCD4F3'],
    '--color-icon-blue': ['#335C8E', '#8DB4E6'],
    '--color-border-blue': ['#335C8E', '#8DB4E6'],
    '--color-background-blue': ['#335C8E1F', '#7FA8DD2E'],

  },

  components: {
    heading: {base: {letterSpacing: '-0.01em'}},
    button: {base: {fontWeight: 'var(--font-weight-semibold)'}},
  },
});
