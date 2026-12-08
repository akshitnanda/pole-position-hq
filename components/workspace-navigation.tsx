"use client";

import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Flag, Radio, Trophy } from "lucide-react";
import type { DriverInsight } from "@/lib/types";
import styles from "./workspace-navigation.module.css";

type Workspace = "live" | "analysis" | "weekend" | "season";
const views = [
  { id: "live", label: "Race room", detail: "Timing & race control", icon: Radio, title: "Read the race. Follow your driver.", description: "F1 timing, driver comparisons and saved briefings in one workspace. Check the session and source status below before drawing conclusions." },
  { id: "analysis", label: "Analysis desk", detail: "Evidence & telemetry", icon: ChartNoAxesCombined, title: "Build a race read you can trace.", description: "Inspect the available telemetry, follow each briefing back to its sources, and save a checkpoint from this session." },
  { id: "weekend", label: "Weekend guide", detail: "Schedule & stories", icon: CalendarDays, title: "Know what’s next on track.", description: "Check the available session schedule and catch up on the stories shaping the weekend." },
  { id: "season", label: "Season archive", detail: "Standings & drivers", icon: Trophy, title: "Know the grid. Compare the record.", description: "Explore drivers and championship standings. Open a dossier to compare recorded results without mixing them with session timing." },
] as const;

export function WorkspaceNavigation({ active, season, driver, savedCount, onChange, onBrief, onSavedBriefs }: {
  active: Workspace; season: number; driver: DriverInsight | null; savedCount: number;
  onChange: (view: Workspace) => void; onBrief: () => void; onSavedBriefs: () => void;
}) {
  return <aside className={styles.sidebar} aria-label="Workspace sidebar">
    <a href="#workspace-content" className={styles.brand}><span>P1</span><div>Pole Position<small>The race intelligence workspace</small></div></a>
    <div className={styles.season}><Flag size={13}/><span>Formula 1</span><b>{season}</b></div>
    <span className={styles.label}>Workspace</span>
    <nav aria-label="Race workspaces">{views.map((view, index) => <button key={view.id} aria-current={active === view.id ? "page" : undefined} onClick={() => onChange(view.id)}>
      <view.icon size={17}/><span>{view.label}<small>{view.detail}</small></span><kbd title="When focus is outside an interactive control">{index + 1}</kbd>
    </button>)}</nav>
    <div className={styles.collection}><span className={styles.label}>Your collection</span><button onClick={onSavedBriefs}><span>Saved briefs</span><b>{savedCount}</b></button><p>Checkpoints from this session.</p></div>
    <div className={styles.bottom}>{driver && <button className={styles.following} onClick={onBrief}><span className={styles.monogram}>{driver.abbreviation}</span><span><small>Following</small><strong>{driver.fullName}</strong><small>{driver.teamName}</small></span><ArrowUpRight size={15}/></button>}<p>Built for a closer look.</p></div>
  </aside>;
}

export function WorkspaceHeading({ active, season }: { active: Workspace; season: number }) {
  const view = views.find(item => item.id === active)!;
  return <section className={styles.intro} aria-labelledby="workspace-title"><div><span className={styles.label}>{view.label} <i/> {season} season</span><h1 id="workspace-title">{view.title}</h1><p>{view.description}</p></div><span className={styles.edition}>POLE POSITION <b>HQ</b></span></section>;
}

export function RaceReadingGuide() {
  return <details className={styles.guide}>
    <summary>New to the race desk? <span>Reading guide & keyboard shortcuts</span></summary>
    <div className={styles.guideBody}>
      <section><h2>Start with the session</h2><p>Read the circuit, race date and snapshot timestamp in Race cockpit. A connected replay is an archived stream, not a live race. Cached means a previously fetched response; fallback means a substitute or modeled source. Inspect Source health for attribution and limitations.</p></section>
      <section><h2>Read the timing</h2><p>A sector is one of three parts of a lap. A delta is a time difference; a negative lap delta means faster. A stint is a run on one set of tyres. Missing values mean unavailable evidence, not zero performance.</p></section>
      <section><h2>Explore a driver</h2><p>Select a timing row to change driver focus. Switch to Driver studio, then choose Race stats or Compare drivers for a frozen dossier. Comparisons show lap deltas only for valid laps from the same session.</p></section>
      <section><h2>Keep the evidence</h2><p>Use Analysis desk for source-linked briefings and saved checkpoints. Saved briefs stay in this page session; export them before leaving. The track scrubber changes the available telemetry sample, not a synchronized historical timing table.</p></section>
      <section className={styles.shortcuts}><h2>Keyboard controls</h2><p><kbd>1</kbd>–<kbd>4</kbd> Switch workspace · <kbd>←</kbd> <kbd>→</kbd> Cycle driver · <kbd>Space</kbd> Toggle telemetry playback.</p><p>Shortcuts apply outside interactive controls. Use Tab to reach controls and Enter or Space to activate them. Escape closes a driver dossier.</p></section>
    </div>
  </details>;
}
