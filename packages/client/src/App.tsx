import React from 'react';
import { SocketProvider, useSocket } from './SocketContext';
import { ThemeProvider, useTheme } from './ThemeContext';
import { StyleProvider } from './StyleContext';
import ThemeToggle from './components/ThemeToggle';
import Home from './components/Home';
import Lobby from './components/Lobby';
import Game from './components/Game';
import InstallPrompt from './components/InstallPrompt';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="h-full w-full bg-void text-white flex flex-col items-center justify-center p-8">
          <div className="panel border border-crimson/30 rounded-xl p-6 max-w-4xl w-full text-center">
            <div className="w-12 h-12 rounded-full bg-crimson/20 border border-crimson/40 flex items-center justify-center mx-auto mb-4">
              <span className="text-xl font-bold text-crimson">!</span>
            </div>
            <h1 className="text-2xl font-bold mb-4">Something went wrong</h1>
            <pre className="bg-ink p-4 rounded text-sm w-full overflow-auto whitespace-pre-wrap text-left text-crimson/80">
              {String(this.state.error.stack || this.state.error)}
            </pre>
            <button
              className="btn btn-primary mt-6 flex items-center gap-2 mx-auto"
              onClick={() => {
                this.setState({ error: null });
                window.location.reload();
              }}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MainRouter() {
  const { roomState, gameState, error, clearError } = useSocket();
  const { resolvedTheme } = useTheme();

  return (
    <div className="h-full w-full flex flex-col items-center overflow-hidden bg-void text-white">
      {/* Error Toast */}
      {error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 panel border border-crimson/40 bg-crimson/10 px-4 py-2 rounded shadow-lg flex items-center gap-3 max-w-sm">
          <span className="text-sm text-crimson">{error}</span>
          <button onClick={clearError} className="font-bold hover:text-crimson text-lg leading-none">&times;</button>
        </div>
      )}

      {/* Theme toggle in top right */}
      <div className="absolute top-4 right-4 z-40">
        <ThemeToggle />
      </div>

      {/* Screen Router: use gameState presence to decide game vs lobby */}
      {!roomState ? (
        <Home />
      ) : gameState ? (
        <Game />
      ) : (
        <Lobby />
      )}

      {/* PWA Install Prompt */}
      <InstallPrompt />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <StyleProvider>
        <SocketProvider>
          <ErrorBoundary>
            <MainRouter />
          </ErrorBoundary>
        </SocketProvider>
      </StyleProvider>
    </ThemeProvider>
  );
}