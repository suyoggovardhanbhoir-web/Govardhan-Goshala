import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../lib/defaults';
import { LangCode } from '../lib/types';
import { tr } from '../lib/i18n';

interface Props {
  lang: LangCode;
  heroSrc: string;
  ambiencePlaying: boolean;
  onToggleAmbience: () => void;
}

const HERO_FRAMES = [
  ASSETS.hero,
  ASSETS.heroPoseUp,
  ASSETS.heroPoseDown,
  ASSETS.heroPoseLow,
];

// Gentle back-and-forth story rhythm:
// Krishna rests hand -> cow blinks -> Krishna strokes forward & calf wags tail ->
// Krishna lovingly pets cheek & calf reaches up -> smoothly glides back
const FRAME_SEQUENCE: number[] = [0, 1, 2, 3, 2, 1];
const FRAME_DURATIONS_MS = [1650, 1250, 1150, 1550, 1100, 1200];

const SUN_MOTES = [
  { top: '14%', left: '34%', size: 'w-1.5 h-1.5', delay: '0s', dur: '8.2s' },
  { top: '20%', left: '42%', size: 'w-1 h-1', delay: '1.8s', dur: '7.4s' },
  { top: '16%', left: '50%', size: 'w-1.5 h-1.5', delay: '3.6s', dur: '9.1s' },
  { top: '28%', left: '38%', size: 'w-1 h-1', delay: '2.4s', dur: '8.6s' },
  { top: '34%', left: '46%', size: 'w-1.5 h-1.5', delay: '4.8s', dur: '7.8s' },
  { top: '24%', left: '57%', size: 'w-1 h-1', delay: '1.1s', dur: '8.9s' },
];

export const AnimatedHeroScene: React.FC<Props> = ({
  lang,
  heroSrc,
  ambiencePlaying,
  onToggleAmbience,
}) => {
  const isDefaultHero = heroSrc === ASSETS.hero;
  const [seqIdx, setSeqIdx] = useState(0);

  useEffect(() => {
    if (!isDefaultHero) return;
    let timer: number | null = null;
    const scheduleNext = (currentIdx: number) => {
      const wait = FRAME_DURATIONS_MS[currentIdx] ?? 1300;
      timer = window.setTimeout(() => {
        const nextIdx = (currentIdx + 1) % FRAME_SEQUENCE.length;
        setSeqIdx(nextIdx);
        scheduleNext(nextIdx);
      }, wait);
    };
    scheduleNext(0);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [isDefaultHero]);

  const activeFrame = isDefaultHero ? FRAME_SEQUENCE[seqIdx] : 0;

  return (
    <div className="brass-corner mx-1 sm:mx-2">
      <div className="relative rounded-sm overflow-hidden border border-[#C99A2E]/45 bg-[#122D21] shadow-2xl shadow-black/35">
        <div className="relative w-full aspect-[16/10] sm:aspect-[16/10] overflow-hidden">
          {isDefaultHero ? (
            <>
              {/* Pixel-locked stacked paintings with velvety crossfade */}
              {HERO_FRAMES.map((src, idx) => (
                <img
                  key={src}
                  src={src}
                  alt={
                    idx === 0
                      ? 'Lord Shri Krishna lovingly petting a Gir cow with calf in sunlit green Mauli Govardhan Goshala'
                      : ''
                  }
                  aria-hidden={idx !== 0}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[700ms] ease-in-out will-change-[opacity] ${
                    activeFrame === idx ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              ))}

              {/* Subtle warm flickering glow over the two mud-hut brass diyas */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute w-7 h-7 rounded-full bg-[radial-gradient(circle,rgba(255,215,120,0.65),rgba(255,165,50,0.18)_55%,transparent_75%)] animate-goshala-diya"
                style={{ left: '11.2%', top: '40.5%', animationDelay: '0ms' }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute w-6 h-6 rounded-full bg-[radial-gradient(circle,rgba(255,215,120,0.6),rgba(255,165,50,0.16)_55%,transparent_75%)] animate-goshala-diya"
                style={{ left: '39.2%', top: '41.5%', animationDelay: '1.1s' }}
              />

              {/* Soft golden morning dust motes drifting through the banyan sunbeams */}
              {SUN_MOTES.map((m, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className={`pointer-events-none absolute ${m.size} rounded-full bg-[#FFE9A8]/85 blur-[0.5px] animate-goshala-mote`}
                  style={{
                    top: m.top,
                    left: m.left,
                    animationDelay: m.delay,
                    animationDuration: m.dur,
                  }}
                />
              ))}
            </>
          ) : (
            <img
              src={heroSrc}
              alt="Lord Shri Krishna with Gir cow and calf in sunlit green Mauli Govardhan Goshala"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}
        </div>

        {/* Bottom Caption & Goshala Morning Sound Toggle */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1E16]/90 via-[#0B1E16]/35 to-transparent px-4 sm:px-5 pt-10 pb-3.5 flex items-center justify-between gap-3 text-[11px] text-[#FAF6EC]/90">
          <span className="font-display tracking-wide truncate">
            {tr(
              lang,
              'माऊली गोवर्धन गोशाळा · महाराष्ट्र',
              'माऊली गोवर्धन गोशाला · महाराष्ट्र',
              'Mauli Govardhan Goshala · Maharashtra'
            )}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="font-mono text-[#E8C56C] tabular-nums hidden sm:inline">
              {tr(lang, 'A2 · शुद्ध देशी', 'A2 · शुद्ध देसी', 'A2 · Shuddh Deshi')}
            </span>
            <button
              type="button"
              onClick={onToggleAmbience}
              aria-label={
                ambiencePlaying
                  ? tr(lang, 'गोशाळेचा आवाज बंद करा', 'गोशाला ध्वनि बंद करें', 'Mute goshala ambience')
                  : tr(lang, 'गोशाळेचा आवाज ऐका', 'गोशाला ध्वनि सुनें', 'Play goshala ambience')
              }
              title={
                ambiencePlaying
                  ? tr(lang, 'गोशाळेचा आवाज सुरू आहे — थांबवण्यासाठी क्लिक करा', 'गोशाला ध्वनि चालू है', 'Stop goshala sound')
                  : tr(lang, 'गायीचे हंबरणे व पक्ष्यांचा किलबिलाट ऐका', 'गाय और पक्षियों की आवाज़ सुनें', 'Hear cow moo & birdsong')
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border text-[11px] font-medium transition-colors cursor-pointer ${
                ambiencePlaying
                  ? 'bg-[#C99A2E]/90 text-[#0E271C] border-[#E8C56C]'
                  : 'bg-[#0B1E16]/75 text-[#FAF6EC]/90 border-[#C99A2E]/50 hover:border-[#E8C56C]'
              }`}
            >
              {ambiencePlaying ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>
                {ambiencePlaying
                  ? tr(lang, 'ध्वनी सुरू', 'ध्वनि चालू', 'Sound On')
                  : tr(lang, 'गोशाळा आवाज', 'गोशाला ध्वनि', 'Ambience')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
