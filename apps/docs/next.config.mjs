import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  // a static export has no image optimizer: without this, every image in the docs points at /_next/image and breaks
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default withMDX(config);
