import React from 'react';
import {
  Camera,
  Flame,
  Ghost,
  Globe,
  MessageCircle,
  Play,
  Send,
  Smartphone,
} from 'lucide-react';

interface AppBrand3DIconProps {
  appName: string;
  size?: 'sm' | 'md' | 'lg';
}

interface BrandPalette {
  gradient: string;
  lipColor: string;
  textColor: string;
  shadowColor: string;
}

function getBrandStyle(appName: string): {
  palette: BrandPalette;
  renderGlyph: (cls: string) => React.ReactNode;
} {
  const name = appName.toLowerCase();

  if (name.includes('whatsapp')) {
    return {
      palette: {
        gradient: 'linear-gradient(160deg, #4ADE80 0%, #22C55E 52%, #15803D 100%)',
        lipColor: '#166534',
        textColor: 'text-white',
        shadowColor: 'rgba(22, 163, 74, 0.42)',
      },
      renderGlyph: (cls) => <MessageCircle className={cls} strokeWidth={2.4} />,
    };
  }

  if (name.includes('snapchat')) {
    return {
      palette: {
        gradient: 'linear-gradient(160deg, #FEF08A 0%, #FACC15 55%, #EAB308 100%)',
        lipColor: '#CA8A04',
        textColor: 'text-slate-900',
        shadowColor: 'rgba(234, 179, 8, 0.42)',
      },
      renderGlyph: (cls) => <Ghost className={cls} strokeWidth={2.4} />,
    };
  }

  if (name.includes('telegram')) {
    return {
      palette: {
        gradient: 'linear-gradient(160deg, #7DD3FC 0%, #0EA5E9 55%, #0369A1 100%)',
        lipColor: '#075985',
        textColor: 'text-white',
        shadowColor: 'rgba(2, 132, 199, 0.44)',
      },
      renderGlyph: (cls) => <Send className={cls} strokeWidth={2.4} />,
    };
  }

  if (name.includes('youtube')) {
    return {
      palette: {
        gradient: 'linear-gradient(160deg, #FCA5A5 0%, #EF4444 48%, #B91C1C 100%)',
        lipColor: '#991B1B',
        textColor: 'text-white',
        shadowColor: 'rgba(220, 38, 38, 0.42)',
      },
      renderGlyph: (cls) => <Play className={cls} strokeWidth={2.5} fill="currentColor" />,
    };
  }

  if (name.includes('instagram')) {
    return {
      palette: {
        gradient: 'linear-gradient(145deg, #FB923C 0%, #EC4899 52%, #7C3AED 100%)',
        lipColor: '#86198F',
        textColor: 'text-white',
        shadowColor: 'rgba(219, 39, 119, 0.42)',
      },
      renderGlyph: (cls) => <Camera className={cls} strokeWidth={2.3} />,
    };
  }

  if (name.includes('free fire')) {
    return {
      palette: {
        gradient: 'linear-gradient(160deg, #FDBA74 0%, #F97316 52%, #C2410C 100%)',
        lipColor: '#9A3412',
        textColor: 'text-white',
        shadowColor: 'rgba(234, 88, 12, 0.44)',
      },
      renderGlyph: (cls) => <Flame className={cls} strokeWidth={2.4} />,
    };
  }

  if (name.includes('chrome') || name.includes('browser')) {
    return {
      palette: {
        gradient: 'linear-gradient(160deg, #60A5FA 0%, #2563EB 55%, #1D4ED8 100%)',
        lipColor: '#1E3A8A',
        textColor: 'text-white',
        shadowColor: 'rgba(37, 99, 235, 0.4)',
      },
      renderGlyph: (cls) => <Globe className={cls} strokeWidth={2.3} />,
    };
  }

  return {
    palette: {
      gradient: 'linear-gradient(160deg, #818CF8 0%, #4F46E5 55%, #3730A3 100%)',
      lipColor: '#312E81',
      textColor: 'text-white',
      shadowColor: 'rgba(79, 70, 229, 0.36)',
    },
    renderGlyph: (cls) => <Smartphone className={cls} strokeWidth={2.3} />,
  };
}

export const AppBrand3DIcon: React.FC<AppBrand3DIconProps> = ({ appName, size = 'md' }) => {
  const { palette, renderGlyph } = getBrandStyle(appName);

  const boxSize =
    size === 'sm'
      ? 'h-8 w-8 rounded-xl'
      : size === 'lg'
        ? 'h-12 w-12 rounded-2xl'
        : 'h-10 w-10 rounded-xl';
  const glyphSize =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <span className="icon-3d-stage inline-flex shrink-0">
      <span
        className={`icon-3d-cube relative inline-flex items-center justify-center border border-white/70 ${boxSize} ${palette.textColor}`}
        style={{
          background: palette.gradient,
          boxShadow: `0 4px 0 ${palette.lipColor}, 0 10px 18px -6px ${palette.shadowColor}, inset 0 2px 2px rgba(255,255,255,0.75)`,
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 top-0.5 h-2 rounded-lg bg-white/40 blur-[0.5px]"
        />
        {renderGlyph(`relative z-10 drop-shadow-sm ${glyphSize}`)}
      </span>
    </span>
  );
};
