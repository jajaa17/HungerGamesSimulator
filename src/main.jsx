import React from 'react';
import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles/capitol.css';
import App from './App.jsx';

// One bad value (an old save, a strange import) should never blank the whole site.
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('App crashed:', error, info?.componentStack); }
  reset = clearSaves => {
    if (clearSaves) ['hg-saved-roster', 'hg-save-v1'].forEach(k => localStorage.removeItem(k));
    window.location.href = window.location.pathname;
  };
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main id="main" className="container py-5 text-center" style={{ maxWidth: 560 }}>
        <h1 className="font-display text-gold fs-3">Something went wrong</h1>
        <p className="font-serif">The Capitol's screens flickered. Your profile and Chronicle are safe.</p>
        <p className="tiny text-muted-capitol">{String(this.state.error?.message || this.state.error)}</p>
        <div className="d-flex gap-2 justify-content-center flex-wrap">
          <button type="button" className="btn btn-gold" onClick={() => this.reset(false)}>Reload</button>
          <button type="button" className="btn btn-outline-gold" onClick={() => this.reset(true)}>Reset the current game and reload</button>
        </div>
      </main>
    );
  }
}

createRoot(document.getElementById('root')).render(<ErrorBoundary><App /></ErrorBoundary>);
