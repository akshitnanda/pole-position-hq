"use client";

import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Flag, Radio, Trophy } from "lucide-react";
import type { DriverInsight } from "@/lib/types";
import styles from "./workspace-navigation.module.css";

type Workspace = "live" | "analysis" | "weekend" | "season";
const views = [
  { id: "live", label: "Race room", detail: "Timing & race control", icon: Radio, title: "The race, in perspective.", description: "Your driver, the field, and every moment that matters." },
  { id: "analysis", label: "Analysis desk", detail: "Evidence & telemetry", icon: ChartNoAxesCombined, title: "Find the edge.", description: "Follow the evidence. Explore the lap. Build your own race read." },
  { id: "weekend", label: "Weekend guide", detail: "Schedule & stories", icon: CalendarDays, title: "Make a weekend of it.", description: "The sessions ahead and the stories shaping the paddock." },
  { id: "season", label: "Season archive", detail: "Standings & drivers", icon: Trophy, title: "Every point tells a story.", description: "Explore the grid, compare drivers, and follow the championship." },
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
      <view.icon size={17}/><span>{view.label}<small>{view.detail}</small></span><kbd>{index + 1}</kbd>
    </button>)}</nav>
    <div className={styles.collection}><span className={styles.label}>Your collection</span><button onClick={onSavedBriefs}><span>Saved briefs</span><b>{savedCount}</b></button><p>Checkpoints from this session.</p></div>
    <div className={styles.bottom}>{driver && <button className={styles.following} onClick={onBrief}><span className={styles.monogram}>{driver.abbreviation}</span><span><small>Following</small><strong>{driver.fullName}</strong><small>{driver.teamName}</small></span><ArrowUpRight size={15}/></button>}<p>Built for a closer look.</p></div>
  </aside>;
}

export function WorkspaceHeading({ active, season }: { active: Workspace; season: number }) {
  const view = views.find(item => item.id === active)!;
  return <section className={styles.intro} aria-labelledby="workspace-title"><div><span className={styles.label}>{view.label} <i/> {season} season</span><h1 id="workspace-title">{view.title}</h1><p>{view.description}</p></div><span className={styles.edition}>POLE POSITION <b>HQ</b></span></section>;
}
