interface AvatarOption {
  id: string;
  label: string;
  bg: string;
  ring: string;
  skin: string;
  hair: string;
  shirt: string;
  hairStyle: 'short' | 'bob' | 'curly' | 'bun' | 'parted' | 'wavy' | 'beanie' | 'cap';
  glasses?: boolean;
  freckles?: boolean;
  headphones?: boolean;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'avatar_01', label: 'Aarav', bg: '#DDEFEC', ring: '#0F5257', skin: '#E0AC8B', hair: '#1D2B2E', shirt: '#0F5257', hairStyle: 'short', glasses: true },
  { id: 'avatar_02', label: 'Diya', bg: '#FFE6D6', ring: '#FF7A3D', skin: '#D49B78', hair: '#2A1E1B', shirt: '#FF7A3D', hairStyle: 'bob', freckles: true },
  { id: 'avatar_03', label: 'Kabir', bg: '#F4EDE1', ring: '#1D6B72', skin: '#C68662', hair: '#1D2B2E', shirt: '#175B61', hairStyle: 'curly', headphones: true },
  { id: 'avatar_04', label: 'Meera', bg: '#DDEFEC', ring: '#FF7A3D', skin: '#E9BC9E', hair: '#3B2A26', shirt: '#0F5257', hairStyle: 'bun', glasses: true },
  { id: 'avatar_05', label: 'Rohan', bg: '#FFE6D6', ring: '#0F5257', skin: '#B57452', hair: '#1D2B2E', shirt: '#E5682D', hairStyle: 'parted' },
  { id: 'avatar_06', label: 'Ananya', bg: '#F4EDE1', ring: '#FF7A3D', skin: '#DDA483', hair: '#241B19', shirt: '#0F5257', hairStyle: 'wavy' },
  { id: 'avatar_07', label: 'Vivaan', bg: '#DDEFEC', ring: '#1D6B72', skin: '#C88966', hair: '#1D2B2E', shirt: '#FF7A3D', hairStyle: 'beanie' },
  { id: 'avatar_08', label: 'Sanya', bg: '#FFE6D6', ring: '#0F5257', skin: '#E4B193', hair: '#2D211E', shirt: '#0F5257', hairStyle: 'curly', glasses: true },
  { id: 'avatar_09', label: 'Arjun', bg: '#F4EDE1', ring: '#FF7A3D', skin: '#A86B4C', hair: '#1D2B2E', shirt: '#1E646A', hairStyle: 'parted', glasses: true },
  { id: 'avatar_10', label: 'Tara', bg: '#DDEFEC', ring: '#FF7A3D', skin: '#D79E7B', hair: '#231A18', shirt: '#FF7A3D', hairStyle: 'bob', headphones: true },
  { id: 'avatar_11', label: 'Dev', bg: '#FFE6D6', ring: '#0F5257', skin: '#CE926F', hair: '#1D2B2E', shirt: '#0F5257', hairStyle: 'wavy', freckles: true },
  { id: 'avatar_12', label: 'Ishita', bg: '#F4EDE1', ring: '#1D6B72', skin: '#E6B79A', hair: '#30221F', shirt: '#D95D24', hairStyle: 'bun' },
  { id: 'avatar_13', label: 'Neil', bg: '#DDEFEC', ring: '#FF7A3D', skin: '#B97856', hair: '#1D2B2E', shirt: '#0F5257', hairStyle: 'cap' },
  { id: 'avatar_14', label: 'Kriti', bg: '#FFE6D6', ring: '#0F5257', skin: '#E7B99B', hair: '#2B1F1C', shirt: '#175B61', hairStyle: 'wavy', glasses: true },
  { id: 'avatar_15', label: 'Yash', bg: '#F4EDE1', ring: '#FF7A3D', skin: '#D29775', hair: '#1D2B2E', shirt: '#FF7A3D', hairStyle: 'beanie', glasses: true },
  { id: 'avatar_16', label: 'Naina', bg: '#DDEFEC', ring: '#0F5257', skin: '#C38260', hair: '#231917', shirt: '#0F5257', hairStyle: 'curly', freckles: true },
];

interface StudentAvatarProps {
  avatarId?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function StudentAvatar({
  avatarId = 'avatar_01',
  size = 'md',
  className = '',
}: StudentAvatarProps) {
  const option = AVATAR_OPTIONS.find((item) => item.id === avatarId) ?? AVATAR_OPTIONS[0];
  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7'
      : size === 'sm'
        ? 'w-10 h-10'
        : size === 'lg'
          ? 'w-16 h-16'
          : size === 'xl'
            ? 'w-20 h-20'
            : 'w-12 h-12';

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 flex items-center justify-center p-0.5 ${className}`}
      style={{
        backgroundColor: option.bg,
        boxShadow: `0 0 0 2px ${option.ring}33`,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="w-full h-full rounded-full">
        {/* Background tint */}
        <circle cx="32" cy="32" r="32" fill={option.bg} />

        {/* Headphones back band */}
        {option.headphones && (
          <path
            d="M15 28 C15 15, 49 15, 49 28"
            stroke="#0F5257"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Shoulders / Shirt */}
        <path
          d="M11 64 C11 49, 21 44, 32 44 C43 44, 53 49, 53 64 Z"
          fill={option.shirt}
        />
        {/* Neck */}
        <rect x="27" y="37" width="10" height="10" rx="4" fill={option.skin} />

        {/* Back hair */}
        {option.hairStyle === 'bob' && (
          <path d="M17 28 C17 14, 47 14, 47 28 L49 43 L15 43 Z" fill={option.hair} />
        )}
        {option.hairStyle === 'wavy' && (
          <path d="M16 28 C16 12, 48 12, 48 28 L50 47 L14 47 Z" fill={option.hair} />
        )}
        {option.hairStyle === 'bun' && (
          <>
            <circle cx="32" cy="11" r="7" fill={option.hair} />
            <path d="M18 26 C18 14, 46 14, 46 26 L46 34 L18 34 Z" fill={option.hair} />
          </>
        )}

        {/* Face */}
        <circle cx="32" cy="27" r="13" fill={option.skin} />

        {/* Front Hair / Accessories */}
        {option.hairStyle === 'short' && (
          <path d="M19 25 C19 14, 45 14, 45 25 C41 19, 23 19, 19 25 Z" fill={option.hair} />
        )}
        {option.hairStyle === 'parted' && (
          <path d="M19 26 C19 13, 45 13, 45 24 C38 17, 27 21, 19 26 Z" fill={option.hair} />
        )}
        {option.hairStyle === 'curly' && (
          <path
            d="M18 25 C16 17, 22 12, 28 13 C32 10, 38 11, 41 14 C46 15, 48 21, 45 26 C40 20, 24 20, 18 25 Z"
            fill={option.hair}
          />
        )}
        {(option.hairStyle === 'bob' ||
          option.hairStyle === 'wavy' ||
          option.hairStyle === 'bun') && (
          <path d="M19 24 C22 15, 42 15, 45 24 C39 18, 25 18, 19 24 Z" fill={option.hair} />
        )}
        {option.hairStyle === 'beanie' && (
          <>
            <path d="M18 23 C19 11, 45 11, 46 23 Z" fill="#FF7A3D" />
            <rect x="17" y="20" width="30" height="5" rx="2.5" fill="#E5682D" />
          </>
        )}
        {option.hairStyle === 'cap' && (
          <>
            <path d="M18 22 C19 12, 45 12, 46 22 Z" fill="#0F5257" />
            <path d="M17 22 L49 22 C49 24, 42 25, 32 23 Z" fill="#0A3D41" />
          </>
        )}

        {/* Headphones earcups */}
        {option.headphones && (
          <>
            <rect x="14" y="24" width="5" height="9" rx="2.5" fill="#FF7A3D" />
            <rect x="45" y="24" width="5" height="9" rx="2.5" fill="#FF7A3D" />
          </>
        )}

        {/* Eyes */}
        <circle cx="27" cy="28" r="1.6" fill="#1D2B2E" />
        <circle cx="37" cy="28" r="1.6" fill="#1D2B2E" />

        {/* Freckles */}
        {option.freckles && (
          <g fill="#B96F4B" opacity="0.7">
            <circle cx="24" cy="31" r="0.8" />
            <circle cx="26" cy="32" r="0.8" />
            <circle cx="38" cy="32" r="0.8" />
            <circle cx="40" cy="31" r="0.8" />
          </g>
        )}

        {/* Glasses */}
        {option.glasses && (
          <g stroke="#1D2B2E" strokeWidth="1.4" fill="none">
            <rect x="22.5" y="25" width="8.5" height="6" rx="2.5" />
            <rect x="33" y="25" width="8.5" height="6" rx="2.5" />
            <line x1="31" y1="27.5" x2="33" y2="27.5" />
          </g>
        )}

        {/* Warm smile */}
        <path
          d="M27.5 33.5 C29.5 36, 34.5 36, 36.5 33.5"
          stroke="#1D2B2E"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
