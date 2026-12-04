'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { loginAction, signUpAction } from '@/app/auth/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

function ErrorText({ msg }: { msg?: string }) {
  if (!msg) return null
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {msg}
    </p>
  )
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, undefined)
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next ?? '/'} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="identifier">Telefon raqam yoki email</Label>
        <Input id="identifier" name="identifier" autoComplete="username" placeholder="+998 90 123 45 67" required className="h-11" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Parol</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="h-11" />
      </div>
      <ErrorText msg={state?.error} />
      <Button type="submit" disabled={pending} className="h-11 text-base">
        {pending ? 'Kirilmoqda...' : 'Kirish'}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Akkauntingiz yo‘qmi?{' '}
        <Link href="/auth/sign-up" className="font-semibold text-primary hover:underline">
          Ro‘yxatdan o‘tish
        </Link>
      </p>
    </form>
  )
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, undefined)
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="full_name">Ism familiya</Label>
        <Input id="full_name" name="full_name" autoComplete="name" required maxLength={80} className="h-11" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">Telefon raqam</Label>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" required className="h-11" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required className="h-11" />
        <p className="text-xs text-muted-foreground">Tasdiqlash havolasi shu manzilga yuboriladi.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Parol</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="h-11" />
      </div>
      <label className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
        <input type="checkbox" name="agree" required className="mt-1 size-4 accent-[var(--primary)]" />
        <span>
          Men{' '}
          <Link href="/legal/terms" className="text-primary underline">
            foydalanish shartlari
          </Link>{' '}
          va{' '}
          <Link href="/legal/privacy" className="text-primary underline">
            maxfiylik siyosati
          </Link>
          ga roziman
        </span>
      </label>
      <ErrorText msg={state?.error} />
      <Button type="submit" disabled={pending} className="h-11 text-base">
        {pending ? 'Yuborilmoqda...' : 'Ro‘yxatdan o‘tish'}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Akkauntingiz bormi?{' '}
        <Link href="/auth/login" className="font-semibold text-primary hover:underline">
          Kirish
        </Link>
      </p>
    </form>
  )
}
