export interface SpeakOptions {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function isTTSSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * Picks the best available English voice from the browser's installed
 * voice list. Pure function (no browser API calls itself) so it can be
 * unit-tested against a plain array of voice-like objects.
 */
export function pickEnglishVoice(
  voices: { lang: string; default: boolean }[]
): { lang: string; default: boolean } | undefined {
  return (
    voices.find((v) => v.lang === "en-US" && v.default) ||
    voices.find((v) => v.lang.startsWith("en-US")) ||
    voices.find((v) => v.lang.startsWith("en")) ||
    voices[0]
  );
}

/**
 * Speaks the AI Stylist's explanation using the browser's built-in
 * text-to-speech engine (Web Speech API). Chosen over a server-side engine
 * like Piper deliberately: it needs no install, no model download, and no
 * server compute — it just works on any modern browser, which fits the
 * project's free-first requirement better than adding another local
 * service to set up. The trade-off, documented in the README, is that
 * voice quality and available voices vary by OS/browser rather than being
 * consistent everywhere.
 */
export function speak(text: string, options: SpeakOptions = {}): void {
  if (!isTTSSupported()) {
    options.onError?.("Voice playback isn't supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel(); // stop anything already playing

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickEnglishVoice(window.speechSynthesis.getVoices());
  if (voice) utterance.voice = voice as SpeechSynthesisVoice;
  utterance.rate = 1;
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onError?.("Voice playback failed. Please try again.");

  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (isTTSSupported()) window.speechSynthesis.cancel();
}
