// Small flat warm editorial spot illustrations for empty states & signature moments

export function SpotPeersIllustration({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
      <ellipse cx="70" cy="94" rx="52" ry="8" fill="#DDEFEC" />
      <circle cx="48" cy="48" r="22" fill="#FFE6D6" />
      <circle cx="92" cy="52" r="20" fill="#DDEFEC" />
      <path
        d="M52 44 C64 34, 78 34, 88 46"
        stroke="#FF7A3D"
        strokeWidth="2.5"
        strokeDasharray="4 4"
        strokeLinecap="round"
      />
      <circle cx="48" cy="43" r="7" fill="#0F5257" />
      <path d="M35 66 C35 56, 61 56, 61 66" fill="#0F5257" />
      <circle cx="92" cy="47" r="6.5" fill="#FF7A3D" />
      <path d="M80 68 C80 59, 104 59, 104 68" fill="#FF7A3D" />
    </svg>
  );
}

export function SpotEnvelopeIllustration({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
      <ellipse cx="70" cy="94" rx="48" ry="8" fill="#FFE6D6" />
      <rect x="28" y="34" width="84" height="52" rx="14" fill="#FFFFFF" stroke="#0F5257" strokeWidth="2.5" />
      <path
        d="M32 40 L70 66 L108 40"
        stroke="#0F5257"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="104" cy="34" r="10" fill="#FF7A3D" />
      <path d="M100 34 L103 37 L109 31" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SpotCompassIllustration({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
      <ellipse cx="70" cy="96" rx="46" ry="7" fill="#DDEFEC" />
      <circle cx="70" cy="52" r="34" fill="#FFFFFF" stroke="#0F5257" strokeWidth="2.5" />
      <circle cx="70" cy="52" r="26" fill="#DDEFEC" />
      <path d="M70 32 L78 54 L70 72 L62 54 Z" fill="#FF7A3D" />
      <circle cx="70" cy="52" r="4" fill="#FFFFFF" />
    </svg>
  );
}

export function SpotAllCaughtUpIllustration({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
      <ellipse cx="70" cy="95" rx="50" ry="8" fill="#FFE6D6" />
      <circle cx="70" cy="52" r="28" fill="#DDEFEC" />
      <path
        d="M57 52 L66 61 L84 43"
        stroke="#0F5257"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="34" r="4" fill="#FF7A3D" />
      <circle cx="108" cy="40" r="3" fill="#0F5257" />
      <circle cx="98" cy="24" r="2.5" fill="#FF7A3D" />
    </svg>
  );
}
