import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { source } from '@/lib/source';
import { getPageImageUrl } from '@/lib/shared';
import { shown } from '@/components/facts';

export const revalidate = false;

// The social card for each docs page, in the site's colours: the canvas, one soft lavender light, the mark.
// Static: written once per page at build time (output: 'export').
const mark = `data:image/png;base64,${readFileSync(join(process.cwd(), 'public/brand/logo/mark-dark-512.png')).toString('base64')}`;

export async function GET(_req: Request, { params }: RouteContext<'/og/docs/[...slug]'>) {
  const { slug } = await params;
  const page = source.getPage(slug.slice(0, -1));
  if (!page) notFound();
  const home = page.slugs.length === 0;
  const title = home ? 'Which foreign species reaches your country next?' : page.data.title;
  // the home's description opens with the same question as its title, so its card says the rest
  const description = home
    ? `A Relate graph of ${shown('records')} first records that ranks what is coming, shows the routes behind each name, and grades its own past warnings.`
    : (page.data.description ?? '');

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          padding: '64px 72px',
          backgroundColor: '#010102',
          backgroundImage: 'radial-gradient(900px 520px at 12% 110%, rgba(94,106,210,0.30), rgba(1,1,2,0) 70%)',
          color: '#F7F8F8',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mark} width={56} height={56} alt="" />
          <span style={{ fontSize: 30, fontWeight: 600, letterSpacing: 1 }}>STOWAWAY</span>
          <span style={{ fontSize: 30, color: '#8A8F98' }}>docs</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto', gap: 22 }}>
          <div style={{ fontSize: title.length > 40 ? 64 : 76, fontWeight: 600, lineHeight: 1.06, letterSpacing: -2, maxWidth: 1000 }}>{title}</div>
          <div style={{ fontSize: 30, lineHeight: 1.35, color: '#D0D6E0', maxWidth: 1000 }}>
            {description.length > 170 ? `${description.slice(0, 167).replace(/\s+\S*$/, '')}…` : description}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 28, marginTop: 40, paddingTop: 24, borderTop: '1px solid #23252A', fontSize: 24, color: '#8A8F98' }}>
          <span style={{ color: '#828FFF' }}>A Relate graph</span>
          <span>{shown('records')} first records</span>
          <span>pre-registered test: {shown('verdict')}</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({
    lang: page.locale,
    slug: getPageImageUrl(page).segments,
  }));
}
