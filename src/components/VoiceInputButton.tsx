import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { LangCode } from '../lib/types';
import { tr } from '../lib/i18n';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function getVoiceLocale(lang: LangCode): string {
  if (lang === 'mr') return 'mr-IN';
  if (lang === 'hi') return 'hi-IN';
  return 'en-IN';
}

interface VoiceInputButtonProps {
  lang: LangCode;
  onTranscript: (text: string) => void;
  mode?: 'replace' | 'append';
  currentValue?: string;
  className?: string;
  size?: 'sm' | 'md';
  title?: string;
}

/**
 * Reusable browser-native Web Speech API voice typing button (Marathi mr-IN, Hindi hi-IN, English en-IN).
 * Zero server cost, zero API keys required.
 */
export const VoiceInputButton: React.FC<VoiceInputButtonProps> = ({
  lang,
  onTranscript,
  mode = 'append',
  currentValue = '',
  className = '',
  size = 'sm',
  title
}) => {
  const [listening, setListening] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const currentValRef = useRef(currentValue);

  useEffect(() => {
    currentValRef.current = currentValue;
  }, [currentValue]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const handleToggle = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setUnsupported(true);
      setTimeout(() => setUnsupported(false), 3000);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = getVoiceLocale(lang);
      rec.continuous = false;
      rec.interimResults = false;

      rec.onresult = (event) => {
        let spoken = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript || '';
          if (piece) spoken += `${piece} `;
        }
        const clean = spoken.trim();
        if (!clean) return;
        if (mode === 'replace' || !currentValRef.current.trim()) {
          onTranscript(clean);
        } else {
          onTranscript(`${currentValRef.current.trim()} ${clean}`);
        }
      };

      rec.onerror = () => {
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const label = unsupported
    ? tr(lang, 'ब्राउझरमध्ये व्हॉइस उपलब्ध नाही', 'ब्राउज़र में वॉइस उपलब्ध नहीं', 'Voice not supported in this browser')
    : listening
    ? tr(lang, 'ऐकत आहे… थांबवण्यासाठी क्लिक करा', 'सुन रहा है… रोकने के लिए क्लिक करें', 'Listening… click to stop')
    : (title || tr(lang, 'बोलून टाईप करा (व्हॉइस टायपिंग)', 'बोलकर लिखें (वॉइस टाइपिंग)', 'Voice typing'));

  const dim = size === 'md' ? 'w-8 h-8' : 'w-7 h-7';
  const iconDim = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={label}
      aria-label={label}
      aria-pressed={listening}
      className={`inline-flex items-center justify-center rounded-md transition-colors cursor-pointer shrink-0 ${dim} ${
        listening
          ? 'bg-[#991B1B] text-white animate-pulse'
          : unsupported
          ? 'bg-[#FEF2F2] dark:bg-[#2E1313] text-[#991B1B] dark:text-[#FCA5A5]'
          : 'text-[#163828]/75 dark:text-[#8FD8B0]/85 hover:bg-[#163828]/10 dark:hover:bg-white/10 hover:text-[#163828] dark:hover:text-[#B9F0D1]'
      } ${className}`}
    >
      {unsupported ? <MicOff className={iconDim} /> : <Mic className={iconDim} />}
    </button>
  );
};

interface VoiceFieldProps {
  lang: LangCode;
  value: string;
  onChangeText: (val: string) => void;
  mode?: 'replace' | 'append';
  className?: string;
  children: React.ReactNode;
  align?: 'center' | 'top';
}

/**
 * Clean relative wrapper that docks a VoiceInputButton inside any input or textarea.
 */
export const VoiceField: React.FC<VoiceFieldProps> = ({
  lang,
  value,
  onChangeText,
  mode = 'append',
  className = '',
  children,
  align = 'center'
}) => (
  <div className={`relative ${className}`}>
    {children}
    <div
      className={`absolute right-1.5 z-10 ${
        align === 'top' ? 'top-1.5' : 'top-1/2 -translate-y-1/2'
      }`}
    >
      <VoiceInputButton
        lang={lang}
        currentValue={value}
        onTranscript={onChangeText}
        mode={mode}
      />
    </div>
  </div>
);
