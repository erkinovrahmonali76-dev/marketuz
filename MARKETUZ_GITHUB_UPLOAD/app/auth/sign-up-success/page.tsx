import Link from 'next/link'
import { MailCheck } from 'lucide-react'
import { AuthShell } from '@/components/auth/auth-shell'

export default function SignUpSuccessPage() {
  return (
    <AuthShell title="Emailingizni tekshiring">
      <div className="flex flex-col items-center gap-4 text-center">
        <MailCheck className="size-12 text-primary" aria-hidden="true" />
        <p className="text-sm leading-relaxed text-muted-foreground">
          Pochtangizga tasdiqlash havolasini yubordik. Havolani bosganingizdan so‘ng akkauntingiz faollashadi.
        </p>
        <Link href="/auth/login" className="font-semibold text-primary hover:underline">
          Kirish sahifasiga qaytish
        </Link>
      </div>
    </AuthShell>
  )
}
