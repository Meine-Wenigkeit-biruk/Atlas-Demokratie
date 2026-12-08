// Vorlesefunktion über die Browser-Sprachausgabe (lokal, keine Cloud).
export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

function germanVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  return voices.find((v) => v.lang === 'de-DE' && v.localService) ?? voices.find((v) => v.lang.startsWith('de'))
}

export function speak(text: string, onEnd?: () => void) {
  if (!ttsSupported) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'de-DE'
  utterance.rate = 0.95
  const voice = germanVoice()
  if (voice) utterance.voice = voice
  utterance.onend = () => onEnd?.()
  utterance.onerror = () => onEnd?.()
  window.speechSynthesis.speak(utterance)
}

export function stopSpeaking() {
  if (ttsSupported) window.speechSynthesis.cancel()
}
