import { Component, type ReactNode } from 'react'

/** Keeps a mistake in one part from taking the whole window with it. */
export class Guard extends Component<{ children: ReactNode; instead?: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch() { this.props.onFail?.() }
  render() {
    if (!this.state.failed) return this.props.children
    return this.props.instead ?? (
      <main className="page">
        <div className="empty">
          <h1>This page broke</h1>
          <p>What you saved is safe. Reload to try again, or go to another page.</p>
          <button type="button" className="box-button cut" onClick={() => location.reload()}>Reload</button>
        </div>
      </main>
    )
  }
}
