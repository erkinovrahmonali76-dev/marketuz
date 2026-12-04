import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { hasError: boolean }

/** Prevent a single malformed API response from leaving the whole site blank. */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MARKETUZ UI]', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-5 py-16 text-center">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border text-2xl" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>!</div>
          <h1 className="font-display text-xl font-bold">Sahifani yuklashda xatolik</h1>
          <p className="mt-2 text-sm leading-6" style={{ color: 'var(--muted)' }}>
            MARKETUZ sahifasida kutilmagan xatolik yuz berdi. Sahifani yangilab qayta urinib ko‘ring.
          </p>
          <button className="btn btn-primary mt-5" onClick={() => window.location.reload()}>
            Sahifani yangilash
          </button>
        </main>
      )
    }
    return this.props.children
  }
}
