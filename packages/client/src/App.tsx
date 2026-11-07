import React from 'react';
import { SocketProvider, useSocket } from './SocketContext';
import Home from './components/Home';
import Lobby from './components/Lobby';
import Game from './components/Game';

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
        <div className="h-full w-full bg-red-900 text-white flex flex-col items-center justify-center p-8">
          <h1 className="text-3xl font-bold mb-4">Something went wrong</h1>
          <pre className="bg-black/50 p-4 rounded text-sm w-full max-w-4xl overflow-auto whitespace-pre-wrap">
            {String(this.state.error.stack || this.state.error)}
          </pre>
          <button
            className="mt-6 bg-white text-red-900 font-bold px-6 py-3 rounded-lg"
            onClick={() => {
              this.setState({ error: null });
              window.location.reload();
            }}
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function MainRouter() {
  const { roomState, gameState, error, clearError } = useSocket();

  return (
    <div className="h-full w-full bg-slate-900 text-slate-100 flex flex-col items-center overflow-hidden">
      {/* Error Toast */}
      {error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white px-4 py-2 rounded shadow-lg flex items-center gap-3 max-w-sm">
          <span className="text-sm">{error}</span>
          <button onClick={clearError} className="font-bold hover:text-red-200 text-lg leading-none">&times;</button>
        </div>
      )}

      {/* Screen Router: use gameState presence to decide game vs lobby */}
      {!roomState ? (
        <Home />
      ) : gameState ? (
        <Game />
      ) : (
        <Lobby />
      )}
    </div>
  );
}

export default function App() {
  return (
    <SocketProvider>
      <ErrorBoundary>
        <MainRouter />
      </ErrorBoundary>
    </SocketProvider>
  );
}
