"use client";

import type { DashboardData } from "@/lib/types";
import { formatBriefDate } from "@/lib/pit-wall-presentation";
import styles from "./feed-recovery.module.css";

export function FeedRecovery({ dashboard, busy, savedCount, onRetry, onSaved, onStudio }: {
  dashboard: DashboardData; busy: boolean; savedCount: number;
  onRetry: () => void; onSaved: () => void; onStudio: () => void;
}) {
  const recovery = dashboard.recovery;
  if (!recovery && dashboard.timingTower?.session && dashboard.timingTower.entries.length && dashboard.standings.length) return null;
  return <section className={styles.panel} aria-label="Feed recovery">
    <div><span className={styles.label}>{recovery ? "Checkpoint available" : "Limited feed coverage"}</span>
      <h2>{recovery ? "Keep reading a preserved snapshot." : "Some feeds are unavailable. Your workspace is still here."}</h2>
      {recovery ? <><p>{recovery.reason}</p><p>Captured <time dateTime={dashboard.generatedAt}>{formatBriefDate(dashboard.generatedAt)}</time> · {recovery.source === "browser" ? "Restored from this browser" : recovery.source === "server-cache" ? "Server checkpoint" : "Retained from an earlier response"}. This is not a live race update.</p></> : <p>No complete race checkpoint is available in this view. Available driver records and saved briefings can still be explored; missing timing is not zero performance.</p>}
    </div>
    <div className={styles.actions}><button onClick={onRetry} disabled={busy}>{busy ? "Checking feeds…" : "Check for feed updates"}</button>
      {dashboard.standings.length > 0 && <button onClick={onStudio}>Explore available drivers</button>}
      {savedCount > 0 && <button onClick={onSaved}>Review saved briefs ({savedCount})</button>}
      <a href="#source-health" onClick={() => {
        const details = document.getElementById("source-health");
        if (details instanceof HTMLDetailsElement) details.open = true;
      }}>Inspect source receipts ↓</a>
    </div>
  </section>;
}
