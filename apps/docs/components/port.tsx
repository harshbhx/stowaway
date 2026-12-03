// Numbers with what they count, for use in MDX: the same stat grid the app uses.
//   <Yard items={[["79,621", "first records", "blue"], ...]} />  (the third value is kept for old pages and ignored)
export function Yard({ items }: { items: [string, string, string?][] }) {
  return (
    <div className="sw-yard not-prose">
      {items.map(([value, label]) => (
        <div key={label} className="sw-crate">
          <b>{value}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
