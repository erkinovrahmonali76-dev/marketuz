export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <span className="ikat-band flex size-8 items-center justify-center rounded-lg" aria-hidden="true">
        <span className="flex size-5 items-center justify-center rounded-md bg-background font-heading text-xs font-bold text-primary">M</span>
      </span>
      <span className="font-heading text-lg font-bold tracking-tight">
        MARKET<span className="text-primary">UZ</span>
      </span>
    </span>
  )
}
