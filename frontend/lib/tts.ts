export interface SpeakOptions {
  lang?: string;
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
export function pickEnglishVoice<T extends { lang: string; default: boolean }>(
  voices: T[]
): T | undefined {
  return (
    voices.find((v) => v.lang === "en-US" && v.default) ||
    voices.find((v) => v.lang.startsWith("en-US")) ||
    voices.find((v) => v.lang.startsWith("en")) ||
    voices[0]
  );
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string
): SpeechSynthesisVoice | undefined {
  const normalizedLang = lang.toLowerCase();
  return (
    voices.find((voice) => voice.lang.toLowerCase() === normalizedLang) ||
    voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(normalizedLang.split("-")[0])
    ) ||
    (normalizedLang.startsWith("en")
      ? pickEnglishVoice(voices)
      : undefined)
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
  const lang = options.lang ?? "en-US";
  const voices = window.speechSynthesis.getVoices();
  const voice = pickVoice(voices, lang);
  if (lang.toLowerCase().startsWith("ur") && voices.length > 0 && !voice) {
    options.onError?.(
      "No Urdu voice is installed on this device. The reply is still available as text."
    );
    return;
  }
  if (voice) utterance.voice = voice;
  utterance.lang = lang;
  utterance.rate = 1;
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onError?.("Voice playback failed. Please try again.");

  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (isTTSSupported()) window.speechSynthesis.cancel();
}
