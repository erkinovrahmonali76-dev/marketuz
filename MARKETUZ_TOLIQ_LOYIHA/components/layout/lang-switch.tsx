'use client'

import { useRouter } from 'next/navigation'

export function LangSwitch({ lang }: { lang: 'uz' | 'ru' }) {
  const router = useRouter()
  const set = (l: 'uz' | 'ru') => {
    document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`
    router.refresh()
  }
  return (
    <div className="flex rounded-full border border-border p-0.5 text-xs font-semibold" role="group" aria-label="Til / Язык">
      {(['uz', 'ru'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => set(l)}
          aria-pressed={lang === l}
          className={`rounded-full px-2.5 py-1 uppercase ${lang === l ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
