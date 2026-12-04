export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-bold text-balance">{title}</h1>
        {subtitle && <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">{children}</div>
    </div>
  )
}
