import { Component, type ReactNode } from 'react'
import { loadSettings } from '../game/settings'
import { forgetTable } from '../hooks/useTable'
import { COPY } from '../i18n'
import { Button } from './kit/Button'

/** If something breaks while drawing, offer a way back instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }

  static getDerivedStateFromError = () => ({ broken: true })

  private startFresh = () => {
    forgetTable()
    location.reload()
  }

  override render() {
    if (!this.state.broken) return this.props.children
    const { crash } = COPY[loadSettings().lang]
    return (
      <main className="night grid min-h-dvh place-items-center p-6">
        <div role="alert" className="flex max-w-md flex-col items-start gap-4">
          <h1 className="text-title font-extrabold">{crash.title}</h1>
          <p className="text-lead text-text-muted">{crash.body}</p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" variant="primary" onClick={() => location.reload()}>
              {crash.reload}
            </Button>
            <Button size="lg" onClick={this.startFresh}>
              {crash.fresh}
            </Button>
          </div>
        </div>
      </main>
    )
  }
}
