// What to do if you think you've seen a species from a list: the one action a newcomer can take,
// modelled on New Zealand's biosecurity pages (note it, photograph it, leave it, report it).
// Used on the overview and on a species' page; the wording lives here once.
export function SeenOne({ name }: { name?: string }) {
  const id = name ? "seen-sp-h" : "seen-h";
  return (
    <section className="card seen-card" aria-labelledby={id}>
      <div className="card-head"><h2 id={id}>{name ? `Think you've seen ${name}?` : "Think you've seen one?"}</h2></div>
      <ol className="seen-steps">
        <li>Note where and when you saw it.</li>
        <li>Take a clear photo, with something for scale.</li>
        <li>Leave it where it is, so you don't spread it.</li>
      </ol>
      <p className="card-body">Then tell your country's plant-protection office (find yours on the <a href="https://www.ippc.int/en/countries/">IPPC country pages</a>) or its environment agency. You can also share the photo on <a href="https://www.inaturalist.org">iNaturalist</a>, where people help name it.</p>
    </section>
  );
}
