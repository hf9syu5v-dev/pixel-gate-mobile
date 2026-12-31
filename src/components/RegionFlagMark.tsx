export function RegionFlagMark({
  code,
  active = false,
  size = 'md',
}: {
  code: string;
  active?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm'
      ? 'h-8 w-8 text-[10px] rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 text-xs rounded-2xl'
        : 'h-10 w-10 text-[11px] rounded-xl';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-mono font-bold tracking-tight transition-colors ${dims} ${
        active
          ? 'bg-[var(--pg-accent)] text-white'
          : 'bg-[var(--pg-elevated)] text-[var(--pg-text)] border border-[var(--pg-border)]'
      }`}
      aria-hidden="true"
    >
      {code === 'AUTO' ? 'AU*' : code}
    </span>
  );
}
