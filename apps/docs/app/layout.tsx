import localFont from 'next/font/local';
import type { Metadata, Viewport } from 'next';
import { Provider } from '@/components/provider';
import './global.css';

// Inter (with its optical-size axis) for everything read, Geist Mono for code. Same as the app.
const text = localFont({
  src: [
    { path: './fonts/Inter-Latin-Variable.woff2', weight: '100 900', style: 'normal' },
    { path: './fonts/Inter-Latin-Italic-Variable.woff2', weight: '100 900', style: 'italic' },
  ],
  variable: '--font-text',
});
const mono = localFont({ src: './fonts/GeistMono-Latin-Variable.woff2', variable: '--font-mono', weight: '100 900' });

export const metadata: Metadata = {
  // social cards and canonical links resolve on the live site, not on whatever host built the export
  metadataBase: new URL('https://stowaway.byharsh.cv'),
  title: { template: '%s | STOWAWAY docs', default: 'STOWAWAY docs' },
  description: 'How STOWAWAY uses Relate to rank which foreign species reaches a country next, and how it grades itself.',
  icons: { icon: '/favicon.svg' },
  openGraph: { siteName: 'STOWAWAY', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#010102' },
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
  ],
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${text.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
