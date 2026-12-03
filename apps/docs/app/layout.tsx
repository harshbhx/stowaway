import localFont from 'next/font/local';
import type { Metadata } from 'next';
import { Provider } from '@/components/provider';
import './global.css';

// Overpass (road-sign lettering) for headings, Atkinson Hyperlegible for reading and code. Same as the app.
const display = localFont({ src: './fonts/Overpass-Variable.woff2', variable: '--font-display', weight: '100 900' });
const text = localFont({
  src: [
    { path: './fonts/AtkinsonHyperlegibleNext-Variable.woff2', weight: '200 800', style: 'normal' },
    { path: './fonts/AtkinsonHyperlegibleNext-Italic-Variable.woff2', weight: '200 800', style: 'italic' },
  ],
  variable: '--font-text',
});
const mono = localFont({ src: './fonts/AtkinsonHyperlegibleMono-Variable.woff2', variable: '--font-mono', weight: '200 800' });

export const metadata: Metadata = {
  title: { template: '%s | STOWAWAY docs', default: 'STOWAWAY docs' },
  description: 'How STOWAWAY uses Relate to rank which invasive species reaches a country next, and how it grades itself.',
  icons: { icon: '/favicon.svg' },
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
