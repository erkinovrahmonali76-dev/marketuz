import type { Metadata } from 'next'
import { SignUpForm } from '@/components/auth/auth-forms'
import { AuthShell } from '@/components/auth/auth-shell'

export const metadata: Metadata = { title: 'Ro‘yxatdan o‘tish', robots: { index: false } }

export default function SignUpPage() {
  return (
    <AuthShell title="MARKETUZ’ga qo‘shiling" subtitle="Bepul akkaunt oching va bugunoq sotishni boshlang">
      <SignUpForm />
    </AuthShell>
  )
}
