import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles, Volume2, X } from 'lucide-react';
import { ASSETS } from '../lib/defaults';
import { LangCode } from '../lib/types';
import { tr } from '../lib/i18n';

interface Props {
  lang: LangCode;
  onEnter?: () => void;
}

type MouthFrame = 'closed' | 'open' | 'oh';

// Natural talking syllable cadence cycle for Marathi / Hindi / English greeting
const TALK_SEQUENCE: MouthFrame[] = [
  'open', 'oh', 'closed', 'open', 'open', 'oh', 'closed', 'oh', 'open', 'closed'
];

const GREETING_AUDIO: Record<LangCode, string> = {
  mr: '/audio/krishna-welcome-mr.mp3',
  hi: '/audio/krishna-welcome-hi.mp3',
  en: '/audio/krishna-welcome-en.mp3',
};

function pickPreferredVoice(voices: SpeechSynthesisVoice[], lang: LangCode): SpeechSynthesisVoice | undefined {
  if (!voices.length) return undefined;
  if (lang === 'mr') {
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('mr')) ||
      voices.find((v) => v.lang.toLowerCase() === 'hi-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.lang.toLowerCase() === 'en-in')
    );
  }
  if (lang === 'hi') {
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('mr')) ||
      voices.find((v) => v.lang.toLowerCase() === 'en-in')
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'))
  );
}

export const KrishnaWelcomeSplash: React.FC<Props> = ({ lang, onEnter }) => {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [isTyping, setIsTyping] = useState(true);
  const [mouthFrame, setMouthFrame] = useState<MouthFrame>('closed');
  const [typedText, setTypedText] = useState('');
  const [needsTapForVoice, setNeedsTapForVoice] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastLipUpdateRef = useRef(0);
  const lipSyncActiveRef = useRef(false);
  const usingAnalyserRef = useRef(false);

  const exitTimerRef = useRef<number | null>(null);
  const typeTimerRef = useRef<number | null>(null);
  const mouthTimerRef = useRef<number | null>(null);
  const idleSmileTimerRef = useRef<number | null>(null);
  const talkIdxRef = useRef(0);
  const spokenOnceRef = useRef(false);

  const greetingText = tr(
    lang,
    'माऊली गोवर्धन गोशाळेत आपले सहर्ष स्वागत!',
    'माऊली गोवर्धन गोशाला में आपका सहर्ष स्वागत है!',
    'Warm welcome to Mauli Govardhan Goshala!'
  );

  const subtitleText = tr(
    lang,
    'ताजे, शुद्ध देशी गीर गाय दूध व लोणी आपल्या सेवेत.',
    'ताज़ा, शुद्ध देसी गिर गाय दूध व मक्खन आपकी सेवा में।',
    'Fresh, pure Desi Gir cow milk and butter at your service.'
  );

  const isTalking = speaking || isTyping;

  const stopLipSyncLoop = useCallback(() => {
    lipSyncActiveRef.current = false;
    usingAnalyserRef.current = false;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const ensureAudioAnalyser = useCallback((el: HTMLAudioElement) => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (!analyserRef.current) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.45;
        analyserRef.current = analyser;
      }
      if (!sourceConnectedRef.current) {
        const source = ctx.createMediaElementSource(el);
        source.connect(analyserRef.current);
        analyserRef.current.connect(ctx.destination);
        sourceConnectedRef.current = true;
      }
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return analyserRef.current;
    } catch {
      return null;
    }
  }, []);

  const startLipSyncLoop = useCallback((analyser: AnalyserNode) => {
    stopLipSyncLoop();
    lipSyncActiveRef.current = true;
    usingAnalyserRef.current = true;
    const data = new Uint8Array(analyser.frequencyBinCount);
    lastLipUpdateRef.current = 0;

    const tick = (now: number) => {
      if (!lipSyncActiveRef.current) return;
      if (now - lastLipUpdateRef.current >= 75) {
        lastLipUpdateRef.current = now;
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / data.length);
        // Thresholds tuned to normalized -15 LUFS mono speech so syllables animate smoothly
        if (rms < 0.028) {
          setMouthFrame('closed');
        } else if (rms < 0.085) {
          setMouthFrame('oh');
        } else {
          setMouthFrame('open');
        }
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [stopLipSyncLoop]);

  const stopSpeech = useCallback(() => {
    stopLipSyncLoop();
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore media pause errors
      }
    }
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore synthesis errors
    }
    setSpeaking(false);
  }, [stopLipSyncLoop]);

  const clearTimers = useCallback(() => {
    if (exitTimerRef.current) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (typeTimerRef.current) {
      window.clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }
    if (mouthTimerRef.current) {
      window.clearInterval(mouthTimerRef.current);
      mouthTimerRef.current = null;
    }
    if (idleSmileTimerRef.current) {
      window.clearInterval(idleSmileTimerRef.current);
      idleSmileTimerRef.current = null;
    }
  }, []);

  const handleClose = useCallback((triggerEnter = false) => {
    if (exiting) return;
    stopSpeech();
    clearTimers();
    if (triggerEnter) {
      onEnter?.();
    }
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      setVisible(false);
    }, 300);
  }, [exiting, stopSpeech, clearTimers, onEnter]);

  const advanceMouthStep = useCallback(() => {
    talkIdxRef.current = (talkIdxRef.current + 1) % TALK_SEQUENCE.length;
    setMouthFrame(TALK_SEQUENCE[talkIdxRef.current]);
  }, []);

  // Browser speech fallback only if static MP3 audio fails to load
  const speakFallbackSynthesis = useCallback(
    (fromUserGesture: boolean) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(greetingText);
        utterance.lang = lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
        utterance.rate = 0.96;
        utterance.pitch = 1.25;
        utterance.volume = 1;
        const chosenVoice = pickPreferredVoice(synth.getVoices(), lang);
        if (chosenVoice) utterance.voice = chosenVoice;

        utterance.onstart = () => {
          setSpeaking(true);
          setNeedsTapForVoice(false);
          talkIdxRef.current = 0;
          setMouthFrame('open');
        };
        utterance.onboundary = () => advanceMouthStep();
        utterance.onend = () => {
          setSpeaking(false);
          setMouthFrame('open');
        };
        utterance.onerror = () => {
          setSpeaking(false);
          if (!fromUserGesture) setNeedsTapForVoice(true);
        };
        window.setTimeout(() => {
          try {
            synth.speak(utterance);
          } catch {
            setNeedsTapForVoice(true);
          }
        }, fromUserGesture ? 20 : 60);
      } catch {
        setNeedsTapForVoice(true);
      }
    },
    [greetingText, lang, advanceMouthStep]
  );

  const speakGreeting = useCallback(
    (fromUserGesture = false) => {
      const audio = audioRef.current;
      if (!audio) {
        speakFallbackSynthesis(fromUserGesture);
        return;
      }

      try {
        stopLipSyncLoop();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
        const desiredSrc = GREETING_AUDIO[lang];
        if (!audio.src.endsWith(desiredSrc)) {
          audio.src = desiredSrc;
        }
        audio.currentTime = 0;
        audio.volume = 1;

        // Only connect AudioContext graph once user initiates or when available safely
        const analyser = fromUserGesture || audioCtxRef.current ? ensureAudioAnalyser(audio) : null;

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              setNeedsTapForVoice(false);
              if (analyser) {
                startLipSyncLoop(analyser);
              }
            })
            .catch(() => {
              setSpeaking(false);
              stopLipSyncLoop();
              setNeedsTapForVoice(true);
            });
        }
      } catch {
        speakFallbackSynthesis(fromUserGesture);
      }
    },
    [lang, ensureAudioAnalyser, startLipSyncLoop, stopLipSyncLoop, speakFallbackSynthesis]
  );

  // Create and preload the cute child voice <audio> element once
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const audio = new Audio(GREETING_AUDIO[lang]);
    audio.preload = 'auto';
    audioRef.current = audio;

    const onPlay = () => {
      setSpeaking(true);
      setNeedsTapForVoice(false);
    };
    const onEnded = () => {
      // Never auto-close when speech finishes
      stopLipSyncLoop();
      setSpeaking(false);
      setMouthFrame('open');
    };
    const onPause = () => {
      if (audio.ended || audio.currentTime === 0) return;
      stopLipSyncLoop();
      setSpeaking(false);
    };
    const onError = () => {
      stopLipSyncLoop();
      setSpeaking(false);
      speakFallbackSynthesis(false);
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);

    return () => {
      stopLipSyncLoop();
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      try {
        audio.pause();
        audio.src = '';
      } catch {
        // ignore cleanup errors
      }
      audioRef.current = null;
      sourceConnectedRef.current = false;
      analyserRef.current = null;
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [lang, stopLipSyncLoop, speakFallbackSynthesis]);

  // Fallback syllable lip-sync while typing OR while audio plays without Web Audio analyser
  useEffect(() => {
    if (!visible) return;

    if (mouthTimerRef.current) {
      window.clearInterval(mouthTimerRef.current);
      mouthTimerRef.current = null;
    }
    if (idleSmileTimerRef.current) {
      window.clearInterval(idleSmileTimerRef.current);
      idleSmileTimerRef.current = null;
    }

    if (isTalking) {
      // When real-time audio analyser is actively driving mouthFrame, skip the timer
      if (!usingAnalyserRef.current) {
        setMouthFrame('open');
        mouthTimerRef.current = window.setInterval(() => {
          if (!usingAnalyserRef.current) {
            advanceMouthStep();
          }
        }, 160);
      }
    } else {
      // Gentle living idle smile alternation when resting
      setMouthFrame('open');
      idleSmileTimerRef.current = window.setInterval(() => {
        setMouthFrame((prev) => (prev === 'open' ? 'closed' : 'open'));
      }, 2400);
    }

    return () => {
      if (mouthTimerRef.current) {
        window.clearInterval(mouthTimerRef.current);
        mouthTimerRef.current = null;
      }
      if (idleSmileTimerRef.current) {
        window.clearInterval(idleSmileTimerRef.current);
        idleSmileTimerRef.current = null;
      }
    };
  }, [visible, isTalking, speaking, advanceMouthStep]);

  // Cute typewriter reveal for Bal Krishna's spoken greeting
  useEffect(() => {
    if (!visible) return;
    setTypedText('');
    setIsTyping(true);
    const chars = Array.from(greetingText);
    let idx = 0;
    typeTimerRef.current = window.setInterval(() => {
      idx += 1;
      setTypedText(chars.slice(0, idx).join(''));
      if (idx >= chars.length && typeTimerRef.current) {
        window.clearInterval(typeTimerRef.current);
        typeTimerRef.current = null;
        setIsTyping(false);
      }
    }, 65);
    return () => {
      if (typeTimerRef.current) {
        window.clearInterval(typeTimerRef.current);
        typeTimerRef.current = null;
      }
    };
  }, [greetingText, visible]);

  // Attempt auto voice greeting once on app open
  useEffect(() => {
    if (!visible || spokenOnceRef.current) return;
    spokenOnceRef.current = true;
    const t = window.setTimeout(() => {
      speakGreeting(false);
    }, 320);
    return () => window.clearTimeout(t);
  }, [visible, speakGreeting]);

  // Allow Escape key to dismiss cleanly
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleClose]);

  // Ensure speech stops cleanly if unmounted
  useEffect(() => {
    return () => {
      stopSpeech();
      clearTimers();
    };
  }, [stopSpeech, clearTimers]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={greetingText}
      className={`fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#0B1E16]/75 backdrop-blur-sm transition-opacity duration-300 no-print ${
        exiting ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div
        className={`relative w-full max-w-[360px] sm:max-w-[390px] bg-[#FAF6EC] dark:bg-[#12221A] border-2 border-[#C99A2E]/75 rounded-3xl shadow-2xl shadow-black/40 overflow-hidden transition-transform duration-300 ${
          exiting ? 'scale-95 translate-y-2' : 'scale-100 translate-y-0'
        }`}
      >
        {/* Soft Ambient Golden Glow Header */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_top,rgba(201,154,46,0.28),transparent_72%)] pointer-events-none"
        />

        {/* Close Button */}
        <button
          type="button"
          onClick={() => handleClose(false)}
          aria-label={tr(lang, 'बंद करा', 'बंद करें', 'Close')}
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/85 dark:bg-[#0D1A13]/85 border border-[#D9CFAF] dark:border-[#2A4236] flex items-center justify-center text-[#4A544E] dark:text-[#C0CFC7] hover:border-[#C99A2E] hover:text-[#112F22] dark:hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative px-6 pt-6 pb-6 flex flex-col items-center text-center">
          {/* Cute Speech Bubble above Bal Krishna */}
          <div className="animate-krishna-bubble relative bg-white dark:bg-[#1A3025] border border-[#C99A2E]/70 rounded-2xl px-4 py-3 shadow-md shadow-[#0E271C]/10 max-w-[310px] mb-3">
            <p className="font-display text-base sm:text-[17px] font-semibold leading-snug text-[#112F22] dark:text-[#FBF6E9] min-h-[2.7rem] flex items-center justify-center">
              <span>
                {typedText || greetingText}
                {isTyping && (
                  <span className="inline-block w-[2px] h-4 ml-0.5 align-middle bg-[#C99A2E] animate-pulse" />
                )}
              </span>
            </p>
            {/* Speaking wave indicator */}
            {isTalking && (
              <div className="flex items-center justify-center gap-0.5 h-3 mt-1.5" aria-hidden="true">
                <span className="w-0.5 h-full rounded-full bg-[#C99A2E] animate-krishna-bar" style={{ animationDelay: '0ms' }} />
                <span className="w-0.5 h-full rounded-full bg-[#C99A2E] animate-krishna-bar" style={{ animationDelay: '150ms' }} />
                <span className="w-0.5 h-full rounded-full bg-[#C99A2E] animate-krishna-bar" style={{ animationDelay: '300ms' }} />
                <span className="w-0.5 h-full rounded-full bg-[#C99A2E] animate-krishna-bar" style={{ animationDelay: '120ms' }} />
              </div>
            )}
            {/* Cute Speech Bubble Pointer Tail */}
            <div
              aria-hidden="true"
              className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-white dark:bg-[#1A3025] border-r border-b border-[#C99A2E]/70"
            />
          </div>

          {/* Animated Lip-Syncing Cute Bal Shri Krishna Eating Loni (Butter) */}
          <button
            type="button"
            onClick={() => speakGreeting(true)}
            title={tr(lang, 'आवाज ऐकण्यासाठी टॅप करा', 'आवाज़ सुनने के लिए टैप करें', 'Tap to hear greeting')}
            className="relative group mt-1 cursor-pointer focus:outline-none"
          >
            {/* Subtle golden speaking ring pulse */}
            {isTalking && (
              <span
                aria-hidden="true"
                className="absolute -inset-2 rounded-full border border-[#C99A2E]/50 animate-ping opacity-40"
              />
            )}

            <Sparkles
              aria-hidden="true"
              className="w-4 h-4 text-[#C99A2E] absolute -top-1 -left-3 animate-krishna-sparkle"
              style={{ animationDelay: '0ms' }}
            />
            <Sparkles
              aria-hidden="true"
              className="w-3.5 h-3.5 text-[#E0B548] absolute top-6 -right-4 animate-krishna-sparkle"
              style={{ animationDelay: '700ms' }}
            />
            <Sparkles
              aria-hidden="true"
              className="w-3 h-3 text-[#C99A2E] absolute bottom-8 -left-4 animate-krishna-sparkle"
              style={{ animationDelay: '1300ms' }}
            />

            <div
              className={`${
                isTalking ? 'animate-krishna-talk' : 'animate-krishna-float'
              } relative w-44 h-44 sm:w-48 sm:h-48 rounded-full p-1.5 border-2 border-[#C99A2E]/80 bg-[#FAF6EC] shadow-lg shadow-[#C99A2E]/25 overflow-hidden transition-transform group-hover:scale-[1.03]`}
            >
              <div className="relative w-full h-full rounded-full overflow-hidden">
                {/* Stacked zero-flicker pixel-aligned mouth frames */}
                <img
                  src={ASSETS.balKrishnaClosed}
                  alt={tr(
                    lang,
                    'लोणी खाणारे गोंडस बाळ श्रीकृष्ण',
                    'माखन खाते प्यारे बाल श्रीकृष्ण',
                    'Cute baby Shri Krishna eating fresh white butter'
                  )}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-75 ${
                    mouthFrame === 'closed' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <img
                  src={ASSETS.balKrishnaWelcome}
                  alt=""
                  aria-hidden="true"
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-75 ${
                    mouthFrame === 'open' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <img
                  src={ASSETS.balKrishnaOh}
                  alt=""
                  aria-hidden="true"
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-75 ${
                    mouthFrame === 'oh' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </div>
            </div>
          </button>

          <p className="text-xs text-[#4A544E] dark:text-[#B4C4BC] mt-3 max-w-[270px] leading-relaxed">
            {subtitleText}
          </p>

          {/* Action Buttons: Listen / Replay Voice & Enter Store */}
          <div className="w-full grid grid-cols-2 gap-2.5 mt-4">
            <button
              type="button"
              onClick={() => speakGreeting(true)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                needsTapForVoice
                  ? 'bg-[#C99A2E] text-[#0E271C] border-[#C99A2E] hover:bg-[#D8AB3E]'
                  : 'bg-white dark:bg-[#192D23] text-[#112F22] dark:text-[#E8C56C] border-[#D5C9A8] dark:border-[#2C473A] hover:border-[#C99A2E]'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              {speaking
                ? tr(lang, 'बोलत आहे...', 'बोल रहे हैं...', 'Speaking...')
                : tr(lang, 'स्वागत ऐका', 'स्वागत सुनें', 'Hear Voice')}
            </button>

            <button
              type="button"
              onClick={() => handleClose(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#112F22] dark:bg-[#23543D] text-[#FAF6EC] text-xs font-semibold hover:bg-[#1A4230] dark:hover:bg-[#2B664A] transition-colors cursor-pointer whitespace-nowrap"
            >
              {tr(lang, 'प्रवेश करा', 'प्रवेश करें', 'Enter Store')}
              <ArrowRight className="w-3.5 h-3.5 text-[#E8C56C]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
