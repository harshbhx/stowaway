import localFont from 'next/font/local';
import type { Metadata } from 'next';
import { Provider } from '@/components/provider';
import './global.css';

const display = localFont({
  src: './fonts/SpaceGrotesk.ttf',
  variable: '--font-display',
  weight: '300 700',
});
const mono = localFont({
  src: [
    { path: './fonts/IBMPlexMono-Regular.ttf', weight: '400' },
    { path: './fonts/IBMPlexMono-Medium.ttf', weight: '500' },
  ],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: { template: '%s · STOWAWAY docs', default: 'STOWAWAY docs' },
  description: 'How STOWAWAY uses Relate to rank which invasive species reaches a country next, and how it grades itself.',
  icons: { icon: '/favicon.svg' },
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
