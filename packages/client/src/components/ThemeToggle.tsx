import React from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '../ThemeContext';

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center gap-1 bg-[#21262d] border border-[#30363d] rounded-lg p-1">
      {(['light', 'dark', 'system'] as const).map((t) => (
        <button
          key={t}
          onClick={() => setTheme(t)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition-all duration-150 ${
            theme === t
              ? 'bg-[#30363d] text-white shadow-sm'
              : 'text-[#8b949e] hover:text-white hover:bg-[#30363d]'
          }`}
          aria-pressed={theme === t}
          title={t.charAt(0).toUpperCase() + t.slice(1)}
        >
          {t === 'light' && <Sun size={14} />}
          {t === 'dark' && <Moon size={14} />}
          {t === 'system' && <Monitor size={14} />}
        </button>
      ))}
    </div>
  );
}