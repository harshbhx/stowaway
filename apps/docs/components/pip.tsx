// Pip in the docs: the same drawing as the site (brand/pip/, written by apps/web/scripts/pip-export.mts).
// Decorative: the caption or the text around it says what Pip stands for.
export function Pip({ mood = 'idle', crate = false, caption, size = 120 }: {
  mood?: 'idle' | 'happy' | 'thinking' | 'searching' | 'curious' | 'concerned';
  crate?: boolean;
  caption?: string;
  size?: number;
}) {
  return (
    <figure className="pip-fig">
      {/* eslint-disable-next-line @next/next/no-img-element -- a static export: a plain SVG file, no optimiser */}
      <img src={`/brand/pip/pip-${crate ? 'crate-' : ''}${mood}.svg`} alt="" width={size} height={size} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
