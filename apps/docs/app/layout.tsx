import localFont from 'next/font/local';
import type { Metadata } from 'next';
import { Provider } from '@/components/provider';
import './global.css';

// Big Shoulders for headings, IBM Plex Sans for reading, Newsreader italic for scientific names.
const display = localFont({ src: './fonts/BigShoulders-Variable.woff2', variable: '--font-display', weight: '100 900' });
const text = localFont({ src: './fonts/IBMPlexSans-Variable.woff2', variable: '--font-text', weight: '100 700' });
const serif = localFont({ src: './fonts/Newsreader-Italic-Variable.woff2', variable: '--font-serif', weight: '200 800', style: 'italic' });
const mono = localFont({
  src: [
    { path: './fonts/IBMPlexMono-Regular.ttf', weight: '400' },
    { path: './fonts/IBMPlexMono-Medium.ttf', weight: '500' },
  ],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: { template: '%s | STOWAWAY docs', default: 'STOWAWAY docs' },
  description: 'How STOWAWAY uses Relate to rank which invasive species reaches a country next, and how it grades itself.',
  icons: { icon: '/favicon.svg' },
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${serif.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
