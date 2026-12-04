import Link from 'next/link'
import { AuthShell } from '@/components/auth/auth-shell'

export default function AuthErrorPage() {
  return (
    <AuthShell title="Havola yaroqsiz" subtitle="Tasdiqlash havolasi eskirgan yoki allaqachon ishlatilgan.">
      <Link href="/auth/login" className="block text-center font-semibold text-primary hover:underline">
        Qaytadan kirish
      </Link>
    </AuthShell>
  )
}
