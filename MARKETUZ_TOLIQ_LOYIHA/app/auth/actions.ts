'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { normalizePhone } from '@/lib/format'

export type AuthState = { error?: string } | undefined

function safeNext(next: unknown) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

export async function loginAction(_: AuthState, formData: FormData): Promise<AuthState> {
  const identifier = String(formData.get('identifier') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!identifier || !password) return { error: 'Login va parolni kiriting' }

  let email = identifier.toLowerCase()
  if (!identifier.includes('@')) {
    const phone = normalizePhone(identifier)
    if (!phone) return { error: 'Telefon raqam yoki email noto‘g‘ri' }
    const { data } = await createServiceClient().from('profiles').select('email').eq('phone', phone).maybeSingle()
    if (!data?.email) return { error: 'Login yoki parol noto‘g‘ri' }
    email = data.email
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    if (error.code === 'email_not_confirmed') return { error: 'Emailingizni tasdiqlang — pochtangizga havola yuborilgan.' }
    if (error.status === 429) return { error: 'Juda ko‘p urinish. Birozdan so‘ng qayta urining.' }
    if (error.code === 'invalid_credentials') return { error: 'Login yoki parol noto‘g‘ri' }
    console.error('[auth] login failed', error.code)
    return { error: 'Kutilmagan xatolik. Qayta urinib ko‘ring.' }
  }
  redirect(safeNext(formData.get('next')))
}

const signUpSchema = z.object({
  full_name: z.string().trim().min(2, 'Ismingizni kiriting').max(80),
  phone: z.string(),
  email: z.string().trim().toLowerCase().email('Email noto‘g‘ri'),
  password: z.string().min(8, 'Parol kamida 8 belgidan iborat bo‘lsin').max(72),
})

export async function signUpAction(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  if (formData.get('agree') !== 'on') return { error: 'Foydalanish shartlariga rozilik bering' }
  const phone = normalizePhone(parsed.data.phone)
  if (!phone) return { error: 'Telefon raqam +998 XX XXX XX XX formatida bo‘lsin' }

  const { data: taken } = await createServiceClient().from('profiles').select('id').eq('phone', phone).maybeSingle()
  if (taken) return { error: 'Bu telefon raqam bilan akkaunt mavjud. Kirish sahifasidan foydalaning.' }

  const h = await headers()
  const origin = h.get('origin') ?? `https://${h.get('host')}`
  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${origin}/auth/callback`,
      data: { full_name: parsed.data.full_name, phone },
    },
  })
  if (error) {
    if (error.code === 'weak_password') return { error: 'Parol juda oddiy. Murakkabroq parol tanlang.' }
    if (error.status === 429) return { error: 'Juda ko‘p urinish. Birozdan so‘ng qayta urining.' }
    if (error.code === 'email_address_invalid') return { error: 'Bu email manzil qabul qilinmadi' }
    console.error('[auth] signup failed', error.code)
    return { error: 'Ro‘yxatdan o‘tishda xatolik. Qayta urinib ko‘ring.' }
  }
  redirect('/auth/sign-up-success')
}

export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
