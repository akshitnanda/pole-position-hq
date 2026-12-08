"use client";

import { Check, Search, X } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { dossierColor } from "@/lib/driver-dossier";
import type { DriverInsight } from "@/lib/types";
import styles from "./driver-grid.module.css";
import { driverStanding, driverMetric } from "@/lib/driver-metrics";

export function DriverGrid({ drivers, selectedId, season, onSelect }: {
  drivers: DriverInsight[]; selectedId: string; season: number; onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const clearSearch = () => { setQuery(""); search.current?.focus(); };
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const results = drivers.filter(driver => {
    const text = `${driver.fullName} ${driver.abbreviation} ${driver.teamName} ${driver.permanentNumber}`.toLocaleLowerCase();
    return terms.every(term => text.includes(term));
  });
  const visible = terms.length || expanded ? results : results.slice(0, 8);
  return <section className={styles.shell} aria-labelledby="grid-title">
    <header className={styles.header}><div><span className={styles.eyebrow}>The collection / {season}</span><h2 id="grid-title">Meet the grid.</h2><p>Select a driver to bring their story into focus.</p></div>
      <div className={styles.search}><Search size={16} aria-hidden="true"/><input ref={search} aria-label="Search drivers" placeholder="Driver, team or number" value={query} onChange={event => setQuery(event.target.value)}/>{query && <button onClick={clearSearch} aria-label="Clear driver search"><X size={15}/></button>}</div>
    </header>
    <p className={styles.results} role="status">{terms.length ? `${results.length} matching drivers` : `${visible.length} of ${drivers.length} drivers`}</p>
    <div className={styles.grid}>{visible.map(driver => <button key={driver.id} className={styles.card} style={{ "--livery": dossierColor(driver.teamColor) } as CSSProperties} aria-pressed={selectedId === driver.id} aria-label={`Select ${driver.fullName}, ${driver.teamName}, championship ${driverStanding(driver)}`} onClick={() => onSelect(driver.id)}>
      <div className={styles.cardTop}><span>#{driver.permanentNumber}</span><span>{selectedId === driver.id ? <><Check size={12}/> Selected</> : driverStanding(driver)}</span></div>
      <span className={styles.code} aria-hidden="true">{driver.abbreviation}</span>
      <strong>{driver.fullName}</strong><span className={styles.team}>{driver.teamName}</span>
      <div className={styles.footer}><span>Championship {driverStanding(driver)}</span><b>{driverMetric(driver, "points")} <small>PTS</small></b></div>
    </button>)}</div>
    {!results.length && <div className={styles.empty}><strong>No drivers match “{query}”.</strong><p>Try a name, team or racing number.</p><button onClick={clearSearch}>Show the grid</button></div>}
    {!terms.length && drivers.length > 8 && <button className={styles.expand} onClick={() => setExpanded(!expanded)}>{expanded ? "Show fewer drivers" : `Explore all ${drivers.length} drivers`}</button>}
  </section>;
}
