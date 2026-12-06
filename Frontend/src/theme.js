// Light / dark (night) mode.
// The choice is stored in localStorage and applied as a `dark` class on <html>;
// index.css holds the dark colours. Charts read their surface/grid colours from
// the helpers below and are redrawn when the theme changes.
import { useEffect, useState } from 'react';
import { Chart } from 'chart.js';

const STORAGE_KEY = 'theme';
const EVENT = 'themechange';

export const isDark = () => document.documentElement.classList.contains('dark');

// Colours for chart.js (scriptable options call these on every redraw)
export const chartSurface = () => (isDark() ? '#111c2e' : '#ffffff');
export const chartGrid = () => (isDark() ? 'rgba(148, 163, 184, 0.14)' : '#f1f5f9');
export const chartTick = () => (isDark() ? '#94a3b8' : '#475569');

function applyChartTheme() {
  Chart.defaults.color = isDark() ? '#94a3b8' : '#666666';
  Chart.defaults.borderColor = isDark() ? 'rgba(148, 163, 184, 0.14)' : 'rgba(0, 0, 0, 0.1)';
  Chart.defaults.elements.arc.borderColor = chartSurface;
  Object.values(Chart.instances).forEach((chart) => chart.update('none'));
}

function apply(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  applyChartTheme();
}

export function initTheme() {
  let saved = 'light';
  try { saved = localStorage.getItem(STORAGE_KEY) || 'light'; } catch { /* storage blocked */ }
  apply(saved);
}

export function setTheme(theme) {
  try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* storage blocked */ }
  apply(theme);
  window.dispatchEvent(new Event(EVENT));
}

export function useTheme() {
  const [theme, setThemeState] = useState(() => (isDark() ? 'dark' : 'light'));
  useEffect(() => {
    const onChange = () => setThemeState(isDark() ? 'dark' : 'light');
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  return [theme, setTheme];
}
