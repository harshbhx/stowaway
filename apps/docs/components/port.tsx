// Containers carrying numbers: the same unit the app is built from, for use in MDX.
//   <Yard items={[["79,621", "first records", "cobalt"], ...]} />
const INK_ON = ['kelp', 'signal', 'mustard', 'sky', 'reefer'];

export function Yard({ items }: { items: [string, string, string][] }) {
  return (
    <div className="sw-yard not-prose">
      {items.map(([value, label, paint]) => (
        <div key={label} className={`sw-crate${INK_ON.includes(paint) ? ' ink' : ''}`} style={{ ['--paint' as string]: `var(--sw-paint-${paint})` }}>
          <b>{value}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
