export interface VoiceRecognitionSession {
  stop: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isWebSpeechSupported(): boolean {
  return getSpeechCtor() !== null;
}

export function startBrowserVoiceRecognition(callbacks: {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (msg: string) => void;
  onEnd: () => void;
}): VoiceRecognitionSession | null {
  const Ctor = getSpeechCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = 'en-IN';
  rec.interimResults = true;
  rec.continuous = false;

  let finalText = '';

  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const phrase = result?.[0]?.transcript ?? '';
      if (result?.isFinal) finalText += `${phrase} `;
      else interim += phrase;
    }
    const combined = `${finalText}${interim}`.trim();
    if (combined) callbacks.onInterim(combined);
  };

  rec.onerror = (ev) => {
    if (ev.error === 'aborted' || ev.error === 'no-speech') return;
    callbacks.onError(
      ev.error === 'not-allowed'
        ? 'Microphone permission denied. Allow mic access in your browser.'
        : `Voice input error: ${ev.error}`,
    );
  };

  rec.onend = () => {
    const clean = finalText.trim();
    if (clean) callbacks.onFinal(clean);
    callbacks.onEnd();
  };

  rec.start();
  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        // Ignore if already stopped
      }
    },
  };
}
