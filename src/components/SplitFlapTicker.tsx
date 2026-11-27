import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const TICKER_ITEMS = ['Study partner', 'Project team', 'Skill swap', 'Friends'] as const;

interface SplitFlapTileProps {
  char: string;
  prevChar: string;
  index: number;
  flipKey: number;
  reducedMotion: boolean;
}

function SplitFlapTile({ char, prevChar, index, flipKey, reducedMotion }: SplitFlapTileProps) {
  const isSpace = char === ' ';

  if (isSpace) {
    return <span className="inline-block w-1.5 sm:w-2 shrink-0" aria-hidden="true" />;
  }

  if (reducedMotion) {
    return (
      <span className="relative inline-flex items-center justify-center w-[21px] h-[29px] sm:w-[25px] sm:h-[34px] rounded-[7px] bg-[#FFFFFF] text-[#0F5257] font-display font-bold text-[13px] sm:text-[15px] shadow-[0_2px_6px_rgba(15,82,87,0.10),0_1px_2px_rgba(29,43,46,0.06)] border border-[#0F5257]/10 select-none">
        {char}
      </span>
    );
  }

  const delay = index * 0.025;
  const changed = char !== prevChar;

  return (
    <span
      className="relative inline-block w-[21px] h-[29px] sm:w-[25px] sm:h-[34px] rounded-[7px] bg-[#FFFFFF] shadow-[0_2px_6px_rgba(15,82,87,0.10),0_1px_2px_rgba(29,43,46,0.06)] border border-[#0F5257]/10 select-none shrink-0"
      style={{ perspective: '240px' }}
    >
      {/* Static top half showing new character */}
      <span className="absolute inset-x-0 top-0 h-1/2 overflow-hidden rounded-t-[6px] bg-[#FFFFFF]">
        <span className="flex items-center justify-center w-full h-[29px] sm:h-[34px] font-display font-bold text-[13px] sm:text-[15px] text-[#0F5257]">
          {char}
        </span>
      </span>

      {/* Static bottom half showing new character */}
      <span className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden rounded-b-[6px] bg-[#FBF6EE]/65">
        <span className="flex items-center justify-center w-full h-[29px] sm:h-[34px] -translate-y-1/2 font-display font-bold text-[13px] sm:text-[15px] text-[#0F5257]">
          {char}
        </span>
      </span>

      {/* Mechanical folding top flap (previous character folding down) */}
      {changed && (
        <motion.span
          key={`top-${flipKey}-${index}`}
          initial={{ rotateX: 0 }}
          animate={{ rotateX: -90 }}
          transition={{ duration: 0.16, delay, ease: [0.4, 0, 0.8, 0.6] }}
          style={{ transformOrigin: '50% 100%', backfaceVisibility: 'hidden' }}
          className="absolute inset-x-0 top-0 h-1/2 overflow-hidden rounded-t-[6px] bg-[#FFFFFF] z-10"
        >
          <span className="flex items-center justify-center w-full h-[29px] sm:h-[34px] font-display font-bold text-[13px] sm:text-[15px] text-[#0F5257]">
            {prevChar === ' ' ? '' : prevChar}
          </span>
        </motion.span>
      )}

      {/* Mechanical unfolding bottom flap (new character landing) */}
      {changed && (
        <motion.span
          key={`bottom-${flipKey}-${index}`}
          initial={{ rotateX: 90 }}
          animate={{ rotateX: 0 }}
          transition={{ duration: 0.18, delay: delay + 0.14, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: '50% 0%', backfaceVisibility: 'hidden' }}
          className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden rounded-b-[6px] bg-[#FBF6EE]/65 z-10"
        >
          <span className="flex items-center justify-center w-full h-[29px] sm:h-[34px] -translate-y-1/2 font-display font-bold text-[13px] sm:text-[15px] text-[#0F5257]">
            {char}
          </span>
        </motion.span>
      )}

      {/* Center hairline split */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#0F5257]/10 z-20"
      />
    </span>
  );
}

export function SplitFlapTicker() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(0);
  const [flipKey, setFlipKey] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      setIndex((current) => {
        const next = (current + 1) % TICKER_ITEMS.length;
        setPrevIndex(current);
        setFlipKey((k) => k + 1);
        return next;
      });
    }, 2500);

    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  const currentPhrase = TICKER_ITEMS[index];
  const previousPhrase = TICKER_ITEMS[prevIndex];

  return (
    <div className="flex flex-wrap items-center gap-2.5 pt-1" aria-live="polite">
      <span className="text-xs sm:text-sm font-medium text-[#6B7B7D] whitespace-nowrap">
        Looking for:
      </span>
      <div className="inline-flex items-center gap-[3px]" aria-label={`Looking for: ${currentPhrase}`}>
        {currentPhrase.split('').map((char, i) => (
          <SplitFlapTile
            key={i}
            char={char}
            prevChar={previousPhrase[i] ?? ' '}
            index={i}
            flipKey={flipKey}
            reducedMotion={prefersReducedMotion}
          />
        ))}
      </div>
    </div>
  );
}
