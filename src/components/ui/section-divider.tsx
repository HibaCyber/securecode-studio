export function HexSectionDivider({ label }: { label: string }) {
  return (
    <div className="relative my-8 flex items-center justify-center">
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[var(--border-subtle)]" />
      <span className="relative z-10 flex items-center gap-3 bg-[var(--bg-canvas)] px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#71717a]">
        <span aria-hidden="true" className="text-[#52525b] font-mono">
          ├
        </span>
        <span>{label}</span>
        <span aria-hidden="true" className="text-[#52525b] font-mono">
          ┤
        </span>
      </span>
    </div>
  );
}
