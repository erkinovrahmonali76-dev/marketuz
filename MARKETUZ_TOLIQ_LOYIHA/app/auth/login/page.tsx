import type { Metadata } from 'next'
import { LoginForm } from '@/components/auth/auth-forms'
import { AuthShell } from '@/components/auth/auth-shell'

export const metadata: Metadata = { title: 'Kirish', robots: { index: false } }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  return (
    <AuthShell title="Xush kelibsiz" subtitle="Telefon raqam yoki email orqali kiring">
      <LoginForm next={next} />
    </AuthShell>
  )
}
