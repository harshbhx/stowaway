import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { gitConfig } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo/lockup-animated-dark.svg" alt="STOWAWAY" width={150} height={26} className="hidden dark:block" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo/lockup-animated-light.svg" alt="STOWAWAY" width={150} height={26} className="block dark:hidden" />
          <span className="sr-only">STOWAWAY docs</span>
        </>
      ),
      url: '/docs',
    },
    links: [
      { text: 'Watch list', url: '/watch', external: true },
      { text: 'Species', url: '/species', external: true },
      { text: 'Scorecard', url: '/scorecard', external: true },
      { text: 'Engine', url: '/engine', external: true },
    ],
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
