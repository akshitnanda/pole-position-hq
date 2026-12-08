function SkeletonBlock({
  className,
}: {
  className: string;
}) {
  return <div aria-hidden="true" className={`rounded-xl border border-[var(--line)] bg-[var(--panel)] ${className}`} />;
}

export function DashboardLoading() {
  return (
    <main aria-busy="true" className="mx-auto flex min-h-screen max-w-[1480px] flex-col gap-4 px-4 py-8 sm:gap-5 sm:px-8 lg:px-12">
      <p className="text-xs font-semibold uppercase tracking-widest">Pole Position HQ</p>
      <h1 className="text-3xl font-bold tracking-tight">Read the race. Follow your driver.</h1>
      <p role="status" className="max-w-xl text-sm leading-6 text-[var(--muted)]">Loading the race desk and checking available sources. Session dates, snapshot timestamps and feed limitations will appear with the data.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonBlock className="h-28" />
        <SkeletonBlock className="h-28" />
        <SkeletonBlock className="h-28" />
      </div>
      <SkeletonBlock className="h-[440px] w-full" />
    </main>
  );
}
