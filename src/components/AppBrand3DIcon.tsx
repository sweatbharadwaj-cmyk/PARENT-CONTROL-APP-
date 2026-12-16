import React from 'react';

interface AppBrand3DIconProps {
  appName: string;
  size?: 'sm' | 'md' | 'lg';
}

interface BrandSpec {
  gradient: string;
  shadowColor: string;
  borderColor: string;
  renderLogo: () => React.ReactNode;
}

function getBrandSpec(appName: string): BrandSpec {
  const name = appName.toLowerCase();

  // Control+: Official attached crystal orb emblem
  if (name.includes('control+') || name.includes('google 1') || name === 'google1') {
    return {
      gradient: '#ffffff',
      shadowColor: 'rgba(155, 38, 223, 0.36)',
      borderColor: 'rgba(255, 255, 255, 0.95)',
      renderLogo: () => (
        <img
          src="/assets/aistudio/image_0a3bee6d.png"
          alt="Control+"
          className="h-full w-full scale-[1.08] object-cover select-none"
          draggable={false}
        />
      ),
    };
  }

  // Official WhatsApp: Round Emerald orb + crisp white speech bubble + classic telephone receiver
  if (name.includes('whatsapp')) {
    return {
      gradient:
        'radial-gradient(110% 70% at 28% 14%, rgba(255,255,255,0.5) 0%, transparent 56%), linear-gradient(145deg, #4df087 0%, #25D366 52%, #128C7E 100%)',
      shadowColor: 'rgba(18, 140, 126, 0.46)',
      borderColor: 'rgba(167, 243, 208, 0.9)',
      renderLogo: () => (
        <svg viewBox="0 0 32 32" className="h-[64%] w-[64%] drop-shadow-sm" aria-hidden="true">
          <path
            fill="#FFFFFF"
            d="M16.02 4.5C9.7 4.5 4.56 9.58 4.56 15.84c0 2.26.67 4.44 1.93 6.3L4.9 27.6l5.65-1.48a11.47 11.47 0 0 0 5.47 1.38c6.32 0 11.46-5.08 11.46-11.34C27.48 9.58 22.34 4.5 16.02 4.5Zm0 20.66c-1.78 0-3.52-.48-5.03-1.39l-.36-.21-3.35.88.89-3.25-.24-.37a9.16 9.16 0 0 1-1.42-4.92c0-5.13 4.21-9.3 9.41-9.3 5.2 0 9.41 4.17 9.41 9.3 0 5.13-4.21 9.26-9.31 9.26Z"
          />
          <path
            fill="#FFFFFF"
            d="M21.18 18.23c-.28-.14-1.66-.82-1.92-.91-.26-.1-.45-.14-.63.14-.19.28-.72.91-.89 1.1-.16.19-.33.21-.61.07-.28-.14-1.19-.44-2.26-1.39-.84-.74-1.4-1.66-1.57-1.94-.16-.28-.02-.43.12-.57.13-.13.28-.33.42-.49.14-.16.19-.28.28-.47.1-.19.05-.35-.02-.49-.07-.14-.63-1.52-.87-2.08-.23-.55-.46-.47-.63-.48h-.54c-.19 0-.49.07-.75.35-.26.28-.98.96-.98 2.34 0 1.38 1 2.71 1.14 2.9.14.19 1.98 3.01 4.8 4.22.67.29 1.19.46 1.6.59.67.21 1.28.18 1.77.11.54-.08 1.66-.68 1.89-1.33.23-.66.23-1.22.16-1.34-.07-.12-.25-.19-.53-.33Z"
          />
        </svg>
      ),
    };
  }

  // Official YouTube: Round Luminous Ruby orb + white play rounded screen & ruby triangle
  if (name.includes('youtube')) {
    return {
      gradient:
        'radial-gradient(110% 70% at 28% 14%, rgba(255,255,255,0.48) 0%, transparent 56%), linear-gradient(145deg, #ff5f5f 0%, #FF0000 52%, #b91c1c 100%)',
      shadowColor: 'rgba(220, 38, 38, 0.46)',
      borderColor: 'rgba(254, 202, 202, 0.9)',
      renderLogo: () => (
        <svg viewBox="0 0 32 32" className="h-[64%] w-[64%] drop-shadow-sm" aria-hidden="true">
          <path
            fill="#FFFFFF"
            d="M27.3 10.6a3.1 3.1 0 0 0-2.18-2.2C23.18 7.88 16 7.88 16 7.88s-7.18 0-9.12.52a3.1 3.1 0 0 0-2.18 2.2C4.2 12.56 4.2 16 4.2 16s0 3.44.5 5.4a3.1 3.1 0 0 0 2.18 2.2c1.94.52 9.12.52 9.12.52s7.18 0 9.12-.52a3.1 3.1 0 0 0 2.18-2.2c.5-1.96.5-5.4.5-5.4s0-3.44-.5-5.4Z"
          />
          <path fill="#E11D48" d="M13.6 19.55V12.45L19.9 16l-6.3 3.55Z" />
        </svg>
      ),
    };
  }

  // Official Instagram: Round Sunset-amber-magenta-indigo crystal orb + rounded camera frame + lens ring
  if (name.includes('instagram')) {
    return {
      gradient:
        'radial-gradient(circle at 26% 108%, #fdf497 0%, #fdf497 8%, #fd5949 44%, #d6249f 70%, #285AEB 100%)',
      shadowColor: 'rgba(214, 36, 159, 0.46)',
      borderColor: 'rgba(251, 207, 232, 0.9)',
      renderLogo: () => (
        <svg viewBox="0 0 32 32" className="h-[60%] w-[60%] drop-shadow-sm" aria-hidden="true">
          <rect
            x="5.5"
            y="5.5"
            width="21"
            height="21"
            rx="6"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.4"
          />
          <circle cx="16" cy="16" r="4.9" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
          <circle cx="22.1" cy="9.9" r="1.5" fill="#FFFFFF" />
        </svg>
      ),
    };
  }

  // Official Google Chrome: Crisp 4-color wheel inside round white crystal orb
  if (name.includes('chrome') || name.includes('browser')) {
    return {
      gradient:
        'radial-gradient(110% 70% at 28% 14%, rgba(255,255,255,0.98) 0%, rgba(235,245,255,0.85) 65%, rgba(212,232,255,0.92) 100%)',
      shadowColor: 'rgba(37, 99, 235, 0.34)',
      borderColor: 'rgba(255, 255, 255, 0.98)',
      renderLogo: () => (
        <svg viewBox="0 0 32 32" className="h-[74%] w-[74%] drop-shadow-xs" aria-hidden="true">
          <circle cx="16" cy="16" r="11" fill="#FFFFFF" />
          <path
            fill="#EA4335"
            d="M16 5a11 11 0 0 1 9.53 5.5H16A5.5 5.5 0 0 0 10.67 14L6.86 7.4A10.97 10.97 0 0 1 16 5Z"
          />
          <path
            fill="#34A853"
            d="M6.86 7.4 11.4 15.26A5.5 5.5 0 0 0 16 21.5l-4.2 7.27A11 11 0 0 1 6.86 7.4Z"
          />
          <path
            fill="#FBBC05"
            d="M25.53 10.5A11 11 0 0 1 11.8 28.77l4.2-7.27a5.5 5.5 0 0 0 4.76-8.25L25.53 10.5Z"
          />
          <circle cx="16" cy="16" r="5.6" fill="#FFFFFF" />
          <circle cx="16" cy="16" r="4.3" fill="#1A73E8" />
        </svg>
      ),
    };
  }

  // Official Snapchat: Round Luminous Yellow orb + classic Ghost silhouette
  if (name.includes('snapchat')) {
    return {
      gradient:
        'radial-gradient(110% 70% at 28% 14%, rgba(255,255,255,0.52) 0%, transparent 56%), linear-gradient(145deg, #FFF740 0%, #FFEB00 55%, #EAB308 100%)',
      shadowColor: 'rgba(234, 179, 8, 0.45)',
      borderColor: 'rgba(254, 240, 138, 0.94)',
      renderLogo: () => (
        <svg viewBox="0 0 32 32" className="h-[66%] w-[66%]" aria-hidden="true">
          <path
            fill="#FFFFFF"
            stroke="#3b2069"
            strokeWidth="1.6"
            strokeLinejoin="round"
            d="M16 5.2c-3.5 0-5.8 2.4-5.8 5.9v2.1c-.6-.2-1.4-.1-1.8.4-.4.5-.2 1.2.4 1.5.5.2 1 .4 1.2.8-.6 1.9-2.2 3.2-4 3.7-.5.1-.8.6-.7 1.1.1.4.4.7.9.8 1.2.2 2.2.7 2.8 1.4.3.3.8.5 1.3.4.9-.2 1.8.2 2.7.7.9.5 1.9 1 3 1s2.1-.5 3-1c.9-.5 1.8-.9 2.7-.7.5.1 1-.1 1.3-.4.6-.7 1.6-1.2 2.8-1.4.5-.1.8-.4.9-.8.1-.5-.2-1-.7-1.1-1.8-.5-3.4-1.8-4-3.7.2-.4.7-.6 1.2-.8.6-.3.8-1 .4-1.5-.4-.5-1.2-.6-1.8-.4v-2.1c0-3.5-2.3-5.9-5.8-5.9Z"
          />
        </svg>
      ),
    };
  }

  // Official Telegram: Round Sky-Cyan orb + crisp paper plane
  if (name.includes('telegram')) {
    return {
      gradient:
        'radial-gradient(110% 70% at 28% 14%, rgba(255,255,255,0.48) 0%, transparent 56%), linear-gradient(145deg, #54C7FC 0%, #2AABEE 52%, #0088CC 100%)',
      shadowColor: 'rgba(0, 136, 204, 0.46)',
      borderColor: 'rgba(186, 230, 253, 0.92)',
      renderLogo: () => (
        <svg viewBox="0 0 32 32" className="h-[60%] w-[60%] drop-shadow-sm" aria-hidden="true">
          <path
            fill="#FFFFFF"
            d="m26.4 7.3-3.7 17.5c-.28 1.25-1.01 1.56-2.05.97l-5.66-4.17-2.73 2.63c-.3.3-.56.56-1.14.56l.41-5.77L22 9.57c.46-.41-.1-.64-.71-.23L8.32 17.51 2.73 15.76c-1.21-.38-1.24-1.21.25-1.8L24.8 5.55c1.01-.38 1.9.23 1.6 1.75Z"
          />
        </svg>
      ),
    };
  }

  // Free Fire: Round Ember-Orange orb + stylized FF flame emblem
  if (name.includes('free fire')) {
    return {
      gradient:
        'radial-gradient(110% 70% at 28% 14%, rgba(255,255,255,0.48) 0%, transparent 56%), linear-gradient(145deg, #FFB347 0%, #FF6B00 52%, #C2410C 100%)',
      shadowColor: 'rgba(234, 88, 12, 0.46)',
      borderColor: 'rgba(254, 215, 170, 0.9)',
      renderLogo: () => (
        <svg viewBox="0 0 32 32" className="h-[64%] w-[64%] drop-shadow-sm" aria-hidden="true">
          <path
            fill="#FFFFFF"
            d="M17.4 4.8c1.2 3.1 4.1 5.4 4.1 9.1 0 2.1-.9 4-2.3 5.2.5-1.5.1-3.1-1.1-4.1-.3 2.3-1.8 3.6-3.2 4.9-.9.8-1.4 1.9-1.2 3.1.2 1.3 1.1 2.4 2.4 2.8-3.8-.2-6.9-3.2-6.9-7.1 0-3.2 2-5.7 4-8.1 1.6-1.9 3.2-3.7 4.2-5.8Zm1.9 17.7 4.2-6.1-1.4 8.5-2.8-2.4Z"
          />
        </svg>
      ),
    };
  }

  // Default Android App Round Sphere
  return {
    gradient:
      'radial-gradient(110% 70% at 28% 14%, rgba(255,255,255,0.48) 0%, transparent 56%), linear-gradient(145deg, #818CF8 0%, #4F46E5 52%, #3730A3 100%)',
    shadowColor: 'rgba(79, 70, 229, 0.42)',
    borderColor: 'rgba(199, 210, 254, 0.9)',
    renderLogo: () => (
      <svg viewBox="0 0 32 32" className="h-[58%] w-[58%] drop-shadow-sm" aria-hidden="true">
        <rect
          x="9"
          y="5"
          width="14"
          height="22"
          rx="3"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.3"
        />
        <circle cx="16" cy="22.5" r="1.4" fill="#FFFFFF" />
      </svg>
    ),
  };
}

export const AppBrand3DIcon: React.FC<AppBrand3DIconProps> = ({ appName, size = 'md' }) => {
  const spec = getBrandSpec(appName);

  const boxSize =
    size === 'sm'
      ? 'h-9 w-9 rounded-full'
      : size === 'lg'
        ? 'h-12 w-12 rounded-full'
        : 'h-10 w-10 rounded-full';

  return (
    <span className="icon-3d-stage inline-flex shrink-0">
      <span
        className={`icon-3d-cube relative inline-flex items-center justify-center overflow-hidden ${boxSize}`}
        style={{
          background: spec.gradient,
          border: `1.5px solid ${spec.borderColor}`,
          boxShadow: `0 8px 20px -5px ${spec.shadowColor}, inset 0 2px 2px rgba(255,255,255,0.85), inset 0 -2px 4px rgba(116,40,175,0.2)`,
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-0.5 h-2 rounded-full bg-white/45 blur-[0.5px]"
        />
        <span className="relative z-10 flex h-full w-full items-center justify-center">
          {spec.renderLogo()}
        </span>
      </span>
    </span>
  );
};
