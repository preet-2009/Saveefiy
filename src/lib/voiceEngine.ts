import type { MultimodalApiKeys } from '../types/finance';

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

export function hasCloudVoiceKey(keys: MultimodalApiKeys): boolean {
  return Boolean(keys.groqApiKey.trim() || keys.openaiApiKey.trim());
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

/**
 * Optional high-accuracy cloud audio transcription via Groq Whisper (free tier) or OpenAI Whisper.
 */
export async function transcribeAudioWithCloudApi(
  blob: Blob,
  keys: MultimodalApiKeys,
): Promise<{ text: string; provider: 'groq_whisper' | 'openai_whisper' }> {
  const useGroq = Boolean(keys.groqApiKey.trim());
  const apiKey = useGroq ? keys.groqApiKey.trim() : keys.openaiApiKey.trim();
  if (!apiKey) {
    throw new Error('No Groq or OpenAI API key configured.');
  }

  const endpoint = useGroq
    ? 'https://api.groq.com/openai/v1/audio/transcriptions'
    : 'https://api.openai.com/v1/audio/transcriptions';
  const model = useGroq ? 'whisper-large-v3-turbo' : 'whisper-1';

  const fd = new FormData();
  fd.append('file', blob, 'voice-note.webm');
  fd.append('model', model);
  fd.append('language', 'en');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: fd,
  });

  if (!res.ok) {
    throw new Error(`Whisper transcription returned HTTP ${res.status}.`);
  }

  const data = (await res.json()) as { text?: string };
  const text = data.text?.trim() ?? '';
  if (!text) throw new Error('Could not hear any speech in the recording.');
  return { text, provider: useGroq ? 'groq_whisper' : 'openai_whisper' };
}
