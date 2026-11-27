import { Globe, Lock, Users } from 'lucide-react';
import type { VisibilityLevel } from '../types/database';

interface VisibilityControlProps {
  value: VisibilityLevel;
  onChange: (next: VisibilityLevel) => void;
  disabledOptions?: VisibilityLevel[];
  compact?: boolean;
}

const OPTIONS: { value: VisibilityLevel; label: string; icon: typeof Lock }[] = [
  { value: 'only_me', label: 'Only me', icon: Lock },
  { value: 'matches', label: 'Matches', icon: Users },
  { value: 'everyone', label: 'Everyone', icon: Globe },
];

export function VisibilityControl({
  value,
  onChange,
  disabledOptions = [],
  compact = false,
}: VisibilityControlProps) {
  const available = OPTIONS.filter((opt) => !disabledOptions.includes(opt.value));

  if (compact) {
    const current = OPTIONS.find((opt) => opt.value === value) ?? OPTIONS[0];
    const CurrentIcon = current.icon;
    const currentIndex = available.findIndex((opt) => opt.value === value);
    const nextOption = available[(currentIndex + 1) % available.length] ?? available[0];

    return (
      <button
        type="button"
        onClick={() => onChange(nextOption.value)}
        title={`Who can see this: ${current.label}. Tap to change.`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-border-warm bg-surface-muted hover:border-teal/40 text-xs font-medium text-ink transition-colors whitespace-nowrap shrink-0"
      >
        <CurrentIcon className="w-3.5 h-3.5 text-teal shrink-0" aria-hidden="true" />
        <span>Visible: {current.label}</span>
      </button>
    );
  }

  return (
    <div
      className="inline-flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-border-warm rounded-xl"
      role="group"
      aria-label="Field visibility"
    >
      {available.map((opt) => {
        const Icon = opt.icon;
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-surface text-teal shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
