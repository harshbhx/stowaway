import { source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { getPageImageUrl, gitConfig } from '@/lib/shared';
import { HomeHero } from '@/components/home';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const MDX = page.data.body;
  const markdownUrl = `/llms.mdx${page.url}.md`;
  // the docs home (index.mdx) opens with its own first screen instead of a title and a description
  const home = page.slugs.length === 0;
  const actions = (
    <div className={home ? 'sw-home-actions flex flex-row gap-2 items-center' : 'flex flex-row gap-2 items-center border-b pb-6'}>
      <MarkdownCopyButton markdownUrl={markdownUrl} />
      <ViewOptionsPopover
        markdownUrl={markdownUrl}
        githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/apps/docs/content/docs/${encodeURI(page.path)}`}
      />
    </div>
  );

  return (
    <DocsPage toc={page.data.toc} full={home || page.data.full} breadcrumb={{ enabled: !home }}>
      {home ? (
        <HomeHero />
      ) : (
        <>
          <DocsTitle>{page.data.title}</DocsTitle>
          <DocsDescription className="mb-0">{page.data.description}</DocsDescription>
          {actions}
        </>
      )}
      {/* sw-toc-reserve keeps the "On this page" column from the first paint: see global.css */}
      <DocsBody className={home ? 'sw-home-body' : page.data.toc.length > 0 ? 'sw-toc-reserve' : undefined}>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
      {home && actions}
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const image = getPageImageUrl(page).url;
  return {
    // the docs home's tab says what the site is, not "Introduction"
    title: page.slugs.length === 0 ? { absolute: 'STOWAWAY docs: which foreign species reaches your country next?' } : page.data.title,
    description: page.data.description,
    alternates: { canonical: page.url },
    openGraph: { type: 'article', url: page.url, siteName: 'STOWAWAY', title: page.data.title, description: page.data.description, images: { url: image, width: 1200, height: 630, alt: page.data.title } },
    twitter: { card: 'summary_large_image', title: page.data.title, description: page.data.description, images: image },
  };
}
