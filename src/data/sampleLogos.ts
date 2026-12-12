export interface SampleLogoPreset {
  id: string;
  name: string;
  brandTitle: string;
  brandSubtitle: string;
  svg: string;
}

export const SAMPLE_LOGOS: SampleLogoPreset[] = [
  {
    id: 'sample-prism',
    name: 'Prism AI',
    brandTitle: 'Prism',
    brandSubtitle: 'Intelligent Workspace',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <defs>
        <linearGradient id="prism-g1" x1="16" y1="14" x2="104" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0A84FF"/>
          <stop offset="55%" stop-color="#5E5CE6"/>
          <stop offset="100%" stop-color="#BF5AF2"/>
        </linearGradient>
        <linearGradient id="prism-g2" x1="28" y1="24" x2="92" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#64D2FF"/>
          <stop offset="100%" stop-color="#0071E3"/>
        </linearGradient>
      </defs>
      <rect x="14" y="14" width="92" height="92" rx="26" fill="url(#prism-g1)" fill-opacity="0.16" stroke="url(#prism-g1)" stroke-width="3.5"/>
      <path d="M60 28L90 82H30L60 28Z" fill="url(#prism-g2)" fill-opacity="0.88"/>
      <path d="M60 28L76 82H44L60 28Z" fill="#FFFFFF" fill-opacity="0.32"/>
      <circle cx="60" cy="64" r="8" fill="#FFFFFF"/>
    </svg>`,
  },
  {
    id: 'sample-nova',
    name: 'Nova Cloud',
    brandTitle: 'Nova Cloud',
    brandSubtitle: 'Zero-latency edge compute',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <defs>
        <linearGradient id="nova-a" x1="15" y1="15" x2="105" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#30D158"/>
          <stop offset="100%" stop-color="#0A84FF"/>
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="44" stroke="url(#nova-a)" stroke-width="5" stroke-dasharray="18 8"/>
      <path d="M60 22C72 42 78 48 98 60C78 72 72 78 60 98C48 78 42 72 22 60C42 48 48 42 60 22Z" fill="url(#nova-a)"/>
      <circle cx="60" cy="60" r="10" fill="#FFFFFF"/>
    </svg>`,
  },
  {
    id: 'sample-strata',
    name: 'Strata Labs',
    brandTitle: 'Strata',
    brandSubtitle: 'Design-first analytics',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <defs>
        <linearGradient id="strata-1" x1="20" y1="20" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FF9F0A"/>
          <stop offset="100%" stop-color="#FF375F"/>
        </linearGradient>
      </defs>
      <rect x="20" y="24" width="80" height="18" rx="9" fill="url(#strata-1)"/>
      <rect x="30" y="51" width="70" height="18" rx="9" fill="url(#strata-1)" fill-opacity="0.82"/>
      <rect x="20" y="78" width="54" height="18" rx="9" fill="url(#strata-1)" fill-opacity="0.62"/>
      <circle cx="91" cy="87" r="9" fill="#FF375F"/>
    </svg>`,
  },
  {
    id: 'sample-orbit',
    name: 'Orbit OS',
    brandTitle: 'Orbit',
    brandSubtitle: 'Built for modern teams',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <defs>
        <linearGradient id="orb-g" x1="18" y1="18" x2="102" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#64D2FF"/>
          <stop offset="100%" stop-color="#5E5CE6"/>
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="60" rx="46" ry="20" transform="rotate(-28 60 60)" stroke="url(#orb-g)" stroke-width="5"/>
      <ellipse cx="60" cy="60" rx="46" ry="20" transform="rotate(28 60 60)" stroke="url(#orb-g)" stroke-width="5" stroke-opacity="0.55"/>
      <circle cx="60" cy="60" r="15" fill="url(#orb-g)"/>
      <circle cx="95" cy="39" r="6" fill="#64D2FF"/>
    </svg>`,
  },
];
