'use client'

import { Moon, Sun } from 'lucide-react'

export function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle('dark')
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {}
  }
  return (
    <button type="button" onClick={toggle} aria-label="Mavzuni almashtirish" className="flex size-10 items-center justify-center rounded-full hover:bg-muted">
      <Sun className="hidden size-5 dark:block" />
      <Moon className="size-5 dark:hidden" />
    </button>
  )
}
