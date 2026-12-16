import { useEffect, useState } from 'react';

export type LuxeThemeId = 'golden-luxe' | 'sunset-amber' | 'crystal-orchid' | 'rose-quartz';
export type HubViewStyle = 'square-glass' | 'golden-wheel' | 'glossy-grid';

export interface LuxeUiPrefs {
  theme: LuxeThemeId;
  hubStyle: HubViewStyle;
  showTelemetryStrip: boolean;
  showWatchDial: boolean;
  showFourGauges: boolean;
}

export const LUXE_THEME_OPTIONS: Array<{
  id: LuxeThemeId;
  name: string;
  subtitle: string;
  swatch: string;
  metaColor: string;
}> = [
  {
    id: 'golden-luxe',
    name: 'Golden Luxe',
    subtitle: 'Sunlit champagne gold + burnished bronze glass',
    swatch: 'linear-gradient(135deg, #9A6F18 0%, #DBA941 55%, #FFF2B2 100%)',
    metaColor: '#9A6F18',
  },
  {
    id: 'sunset-amber',
    name: 'Sunset Gel',
    subtitle: 'Warm crimson coral + mango amber gel',
    swatch: 'linear-gradient(135deg, #DC4C35 0%, #E69D24 55%, #FCD34D 100%)',
    metaColor: '#C84B28',
  },
  {
    id: 'crystal-orchid',
    name: 'Royal Orchid',
    subtitle: 'Light frosted pearl-orchid crystal',
    swatch: 'linear-gradient(135deg, #B842E6 0%, #EAB4FF 65%, #FFFFFF 100%)',
    metaColor: '#E8C6FF',
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz',
    subtitle: 'Sakura rose-gold + pearl coral glass',
    swatch: 'linear-gradient(135deg, #E11D74 0%, #F472B6 60%, #FFE4F2 100%)',
    metaColor: '#DF3E7C',
  },
];

export const HUB_STYLE_OPTIONS: Array<{
  id: HubViewStyle;
  label: string;
  sublabel: string;
}> = [
  { id: 'square-glass', label: 'Square Glass', sublabel: '3D Frosted Cards' },
  { id: 'golden-wheel', label: 'Golden 3D Wheel', sublabel: 'Gold Medallion Carousel' },
  { id: 'glossy-grid', label: 'Glossy Gel Grid', sublabel: '3D Specular Tiles' },
];

const STORAGE_KEY = 'controlplus_luxe_ui_prefs_v1';

const DEFAULT_PREFS: LuxeUiPrefs = {
  theme: 'golden-luxe',
  hubStyle: 'square-glass',
  showTelemetryStrip: true,
  showWatchDial: true,
  showFourGauges: true,
};

export function readLuxeUiPrefs(): LuxeUiPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<LuxeUiPrefs>;
    return {
      theme:
        parsed.theme && LUXE_THEME_OPTIONS.some((t) => t.id === parsed.theme)
          ? parsed.theme
          : DEFAULT_PREFS.theme,
      hubStyle:
        parsed.hubStyle && HUB_STYLE_OPTIONS.some((h) => h.id === parsed.hubStyle)
          ? parsed.hubStyle
          : DEFAULT_PREFS.hubStyle,
      showTelemetryStrip:
        typeof parsed.showTelemetryStrip === 'boolean'
          ? parsed.showTelemetryStrip
          : DEFAULT_PREFS.showTelemetryStrip,
      showWatchDial:
        typeof parsed.showWatchDial === 'boolean'
          ? parsed.showWatchDial
          : DEFAULT_PREFS.showWatchDial,
      showFourGauges:
        typeof parsed.showFourGauges === 'boolean'
          ? parsed.showFourGauges
          : DEFAULT_PREFS.showFourGauges,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function applyLuxeThemeToDocument(themeId: LuxeThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = themeId;
  const option = LUXE_THEME_OPTIONS.find((t) => t.id === themeId) || LUXE_THEME_OPTIONS[0];
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', option.metaColor);
  }
}

// Apply immediately on module load to avoid FOUC
if (typeof window !== 'undefined') {
  applyLuxeThemeToDocument(readLuxeUiPrefs().theme);
}

const listeners = new Set<(prefs: LuxeUiPrefs) => void>();

export function updateLuxeUiPrefs(patch: Partial<LuxeUiPrefs>): LuxeUiPrefs {
  const next: LuxeUiPrefs = { ...readLuxeUiPrefs(), ...patch };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  applyLuxeThemeToDocument(next.theme);
  listeners.forEach((cb) => cb(next));
  return next;
}

export function useLuxeUiPrefs(): [LuxeUiPrefs, (patch: Partial<LuxeUiPrefs>) => void] {
  const [prefs, setPrefs] = useState<LuxeUiPrefs>(() => readLuxeUiPrefs());

  useEffect(() => {
    applyLuxeThemeToDocument(prefs.theme);
    const onChange = (next: LuxeUiPrefs) => setPrefs(next);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, [prefs.theme]);

  return [prefs, (patch) => updateLuxeUiPrefs(patch)];
}
