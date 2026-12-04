'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'

export function NotificationBell({ userId, initialCount, label }: { userId: string; initialCount: number; label: string }) {
  const [count, setCount] = useState(initialCount)

  useEffect(() => setCount(initialCount), [initialCount])

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`notif-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
        setCount((c) => c + 1)
        const n = payload.new as { title: string; body: string | null }
        toast(n.title, { description: n.body ?? undefined })
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  return (
    <Link href="/notifications" aria-label={`${label}${count ? ` (${count})` : ''}`} className="relative flex size-10 items-center justify-center rounded-full hover:bg-muted">
      <Bell className="size-5" />
      {count > 0 && (
        <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-bold text-primary-foreground">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
