import { useEffect, useState } from 'react';

export type ThemeMode = 'dark' | 'light' | 'system';

const THEME_STORAGE_KEY = 'pixel-gate-theme-v1';

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const shouldDark = theme === 'dark' || (theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldDark);
      setIsDark(shouldDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', shouldDark ? '#13121a' : '#f5f4f9');
      }
    };

    apply();
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }

    if (theme === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
  }, [theme]);

  const toggleDarkLight = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return { theme, setTheme, isDark, toggleDarkLight };
}
