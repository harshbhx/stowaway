// The watch bulletin: /bulletin?place=<id>&year=2023&group=<g|all>. One page per place, made for print (A4 or Letter)
// and clean on screen, drawn from the answers computed ahead of time (lib/precomputed.ts), so it needs no graph and
// appears at once. It stands outside the app's frame: no sidebar, no guide, nothing around it when printed.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { bulletinLink, bulletinRows, DATA_VERSION, fetchSignals, GROUP_NAME, SITE_URL, type Signals } from "../lib/bulletin";
import { GROUP_LABEL, longDate, usePlaces, useForecastSeal, YEARS, yearLabel } from "../lib/data";
import { rankList } from "../lib/lists";
import { the } from "../lib/names";
import { useHome } from "../lib/place";
import { expandPlace, fetchPlace, type Expanded } from "../lib/precomputed";
import { ArrowLeft, Printer } from "../ui/icons";
import { ModeButton } from "../ui/Shell";
import "../styles/bulletin.css";

type Loaded = { status: "loading" } | { status: "none" } | { status: "ready"; list: Expanded["lists"][number][1] };

export function Bulletin() {
  const [sp] = useSearchParams();
  const home = useHome();
  const places = usePlaces();
  const seal = useForecastSeal();
  const place = Number(sp.get("place") || home.id || 80);
  const y = Number(sp.get("year"));
  const year = (YEARS as readonly number[]).includes(y) ? y : 2023;
  const g = sp.get("group");
  const group = g === "insects" || g === "plants" || g === "other" ? g : null;
  const today = year === 2023;
  const name = places?.find((p) => p.id === place)?.name ?? null;

  const [got, setGot] = useState<{ key: string; state: Loaded } | null>(null);
  const key = `${place} ${year} ${group}`;
  useEffect(() => {
    let on = true;
    void fetchPlace(place).then((file) => {
      if (!on) return;
      const list = file && places ? expandPlace(file, undefined, places).lists.find(([a]) => a.year === year && a.group === group)?.[1] : undefined;
      if (file && !places) return; // places arrive in a moment; this runs again
      setGot({ key, state: list ? { status: "ready", list } : { status: "none" } });
    });
    return () => {
      on = false;
    };
  }, [place, year, group, key, places]);

  // the place's early signals: only today's list has any (they are for the sealed list of today)
  const [signals, setSignals] = useState<Signals | null | undefined>(undefined);
  useEffect(() => {
    if (!today) return;
    let on = true;
    setSignals(undefined);
    void fetchSignals(place).then((s) => on && setSignals(s));
    return () => {
      on = false;
    };
  }, [place, today]);

  const state: Loaded = got?.key === key ? got.state : { status: "loading" };
  const view = useMemo(() => (state.status === "ready" ? bulletinRows(rankList(state.list.rows, state.list.seen).ranked) : null), [state]);
  const generated = useMemo(() => longDate(new Date().toISOString()), []);
  const tn = name ? the(name) : "this place";
  const what = group ? GROUP_LABEL[group] : "All species";
  const listHref = `/watch?place=${place}&year=${year}&group=${group ?? "all"}`;
  const short = bulletinLink(place, year, group);

  return (
    <div className="bulletin-page">
      <nav className="bulletin-bar" aria-label="Bulletin actions">
        <Button label="Back to the list" variant="ghost" icon={<Icon icon={ArrowLeft} size="sm" />} href={listHref} />
        <span className="bulletin-bar-end">
          <ModeButton />
          <Button variant="primary" label="Print bulletin" icon={<Icon icon={Printer} size="sm" />} isDisabled={state.status !== "ready"} onClick={() => window.print()} />
        </span>
      </nav>
      <main id="content" className="bulletin" aria-busy={state.status === "loading"}>
        {state.status === "loading" || !name ? (
          <p role="status" className="bl-note">Preparing the bulletin.</p>
        ) : state.status === "none" || !view ? (
          <>
            <h1>Watch bulletin: {name}</h1>
            <p className="bl-note">There is no ready-made list for {tn} with these settings, so there is nothing to print. <Link to={listHref}>Open the list</Link>, which is ranked in your browser.</p>
          </>
        ) : (
          <>
            <div className="bl-head">
              <p className="bl-brand">STOWAWAY</p>
              <h1>Watch bulletin: {name}</h1>
              <p className="bl-sub">
                {what} most likely to be recorded in {tn} next{today ? "" : `, forecast with records up to ${year} and nothing after`}.
              </p>
              <dl className="bl-meta">
                <div><dt>Generated</dt><dd>{generated}</dd></div>
                <div><dt>List</dt><dd>{yearLabel(year)}{today ? ", records up to 2023" : ""}</dd></div>
                <div><dt>Data</dt><dd>{DATA_VERSION}</dd></div>
                {today && seal && <div><dt>Sealed list</dt><dd><span className="bl-mono">{seal.sha256.slice(0, 12)}</span>, sealed {longDate(seal.sealedOn)}</dd></div>}
              </dl>
            </div>

            <section aria-labelledby="b-top">
              <h2 id="b-top">The {view.rows.length} species to watch for</h2>
              <table className="bl-table">
                <caption className="bl-sr">The {view.rows.length} species most likely to be recorded in {tn} next, with the places each is already recorded in</caption>
                <thead>
                  <tr><th scope="col" className="bl-rank">Rank</th><th scope="col">Species</th><th scope="col">Group</th><th scope="col">Already recorded in</th></tr>
                </thead>
                <tbody>
                  {view.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="bl-rank">{r.rank}</td>
                      <td>
                        {r.common ? <><b>{r.common}</b><br /><i>{r.name}</i></> : <b><i>{r.name}</i></b>}
                      </td>
                      <td>{GROUP_NAME[r.group] ?? r.group}</td>
                      <td>{r.alreadyIn.join(", ")}{r.routes > r.alreadyIn.length ? `, and ${r.routes - r.alreadyIn.length} more` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <div className="bl-cols">
              <section aria-labelledby="b-from">
                <h2 id="b-from">Where they would come from</h2>
                {view.sources.length ? (
                  <ul className="bl-list">
                    {view.sources.map((s) => <li key={s.place}><b>{s.place}</b>, on the route of {s.species} of the {view.rows.length}</li>)}
                  </ul>
                ) : <p className="bl-note">No routes into {tn} are strong enough to name.</p>}
              </section>
              <section aria-labelledby="b-signals">
                <h2 id="b-signals">Early signals for {tn}{group && today ? ", all groups" : ""}</h2>
                {!today ? (
                  <p className="bl-note">Early signals are kept for today's list only.</p>
                ) : signals === undefined ? (
                  <p className="bl-note" role="status">Checking for early signals.</p>
                ) : signals === null ? (
                  <p className="bl-note">Not available offline. The daily check of GBIF records since sealing could not be reached from here.</p>
                ) : signals.items.length === 0 ? (
                  <p className="bl-note">None. GBIF has no record dated 2024 or later of a species on {tn}'s sealed list that it did not hold before{signals.ranAt ? ` (checked ${longDate(signals.ranAt)})` : ""}.</p>
                ) : (
                  <>
                    <ul className="bl-list">{signals.items.slice(0, 4).map((i) => <li key={i.title}>{i.title}</li>)}</ul>
                    <p className="bl-note">{signals.items.length > 4 ? `${signals.items.length - 4} more. ` : ""}A GBIF record is a signal, not a confirmed first record{signals.ranAt ? `. Checked ${longDate(signals.ranAt)}` : ""}.</p>
                  </>
                )}
              </section>
            </div>

            <section aria-labelledby="b-read">
              <h2 id="b-read">How to read this</h2>
              <p>{today
                ? <>This is a forecast, not a record. None of these species has a first record for {tn} in FirstRecords, and none was set aside by the other checks (10 or more GBIF records there, or a GRIIS checklist entry), but a few may already be present. Most of the names will miss.</>
                : <>This is a forecast from the records up to {year}: none of these species had a first record for {tn} by then, and most of the names will miss.</>}
                {" "}They are the ones whose routes into {tn} look strongest, so they are the ones worth knowing by sight.</p>
              <p>If you find one of them, or something you cannot name, check with your plant-protection office.</p>
            </section>

            <div className="bl-foot">
              <p>
                Live list: <a href={short}>{short.replace("https://", "")}</a>. Site: <a href={SITE_URL}>{SITE_URL.replace("https://", "")}</a>. What it cannot do: <a href={`${SITE_URL}/docs/limits`}>{SITE_URL.replace("https://", "")}/docs/limits</a>.
              </p>
              <p>Made from {DATA_VERSION} (CC BY 4.0) and routes learned in Relate by Neo4j. Nothing about you was collected to make this page.</p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
