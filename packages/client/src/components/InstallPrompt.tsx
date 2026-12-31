import React, { useState, useEffect } from 'react';

interface InstallPromptProps {
  onDismiss?: () => void;
}

export default function InstallPrompt({ onDismiss }: InstallPromptProps) {
  const [showPrompt, setShowPrompt] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    const handleAppInstalled = () => {
      setShowPrompt(false);
      setDeferredPrompt(null);
      console.log('PWA was installed');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      console.log('User accepted the install prompt');
    } else {
      console.log('User dismissed the install prompt');
    }

    setDeferredPrompt(null);
    setShowPrompt(false);
    onDismiss?.();
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    onDismiss?.();
  };

  if (!showPrompt || !deferredPrompt) {
    return null;
  }

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md animate-slide-up"
      role="dialog"
      aria-labelledby="install-title"
      aria-describedby="install-desc"
    >
      <div className="panel border border-glass-muted p-6 shadow-2xl rounded-xl">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-crimson to-cyan flex items-center justify-center">
            <span className="text-xl font-bold text-white">S6</span>
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="install-title" className="text-lg font-bold text-white">
              Install Super 6
            </h3>
            <p id="install-desc" className="mt-1 text-sm text-muted">
              Add to home screen for full-screen play, offline access &amp; faster loading
            </p>
          </div>
          <button
            onClick={handleDismiss}
            className="flex-shrink-0 text-muted hover:text-white transition-colors"
            aria-label="Dismiss"
          >
            <span className="text-xl font-bold">×</span>
          </button>
        </div>
        <div className="mt-4 flex gap-3">
          <button
            onClick={handleDismiss}
            className="btn btn--ghost flex-1 py-2.5 text-sm font-medium"
          >
            Later
          </button>
          <button
            onClick={handleInstall}
            className="btn btn--primary flex-1 py-2.5 text-sm font-semibold"
          >
            Install
          </button>
        </div>
      </div>
    </div>
  );
}

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}