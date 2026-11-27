import { motion, useReducedMotion } from 'motion/react';
import { APP_CONFIG } from '../lib/config';

const CAMPUS_TERMS = [
  { text: APP_CONFIG.collegeName, accent: false },
  { text: `Verified @${APP_CONFIG.allowedEmailDomain}`, accent: true },
  { text: 'Explainable Peer Matching', accent: false },
  { text: 'Study Partners', accent: false },
  { text: 'Hackathon & Project Teams', accent: true },
  { text: 'Skill Swaps', accent: false },
  { text: 'Weekly Meetup Roulette', accent: false },
  { text: 'Mutual Handle Reveal', accent: true },
  { text: 'Per-Field Privacy Controls', accent: false },
  { text: 'k ≥ 5 Anonymized Insights', accent: false },
  { text: 'Zero Noisy Feeds', accent: true },
  { text: 'One-Tap Data Deletion', accent: false },
];

function MarqueeSequence({ hidden }: { hidden?: boolean }) {
  return (
    <div
      aria-hidden={hidden || undefined}
      className="flex shrink-0 items-center gap-7 pr-7"
    >
      {CAMPUS_TERMS.map((item) => (
        <span key={item.text} className="inline-flex items-center gap-7 whitespace-nowrap">
          <span
            className={`font-display text-[13px] tracking-[-0.01em] ${
              item.accent
                ? 'font-semibold text-[#0F5257]'
                : 'font-medium text-[#1D2B2E]/85'
            }`}
          >
            {item.text}
          </span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rotate-45 rounded-[1px] bg-[#FF7A3D]/80 shrink-0"
          />
        </span>
      ))}
    </div>
  );
}

export function CampusMarquee() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      role="region"
      aria-label="Student Connect highlights"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some', margin: '0px 0px -36px 0px' }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 w-full border-y border-[#1D2B2E]/[0.08] bg-[#FFFFFF]/60 backdrop-blur-xs py-3 overflow-hidden select-none"
    >
      {prefersReducedMotion ? (
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          {CAMPUS_TERMS.map((item, index) => (
            <span key={item.text} className="inline-flex items-center gap-6 whitespace-nowrap">
              <span
                className={`font-display text-[13px] tracking-[-0.01em] ${
                  item.accent ? 'font-semibold text-[#0F5257]' : 'font-medium text-[#1D2B2E]/85'
                }`}
              >
                {item.text}
              </span>
              {index < CAMPUS_TERMS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rotate-45 rounded-[1px] bg-[#FF7A3D]/80 shrink-0"
                />
              )}
            </span>
          ))}
        </div>
      ) : (
        <div className="mx-auto max-w-[1600px] overflow-hidden marquee-edge-mask">
          <div className="flex w-max items-center campus-marquee-track hover:[animation-play-state:paused]">
            <MarqueeSequence />
            <MarqueeSequence hidden />
          </div>
        </div>
      )}
    </motion.div>
  );
}
