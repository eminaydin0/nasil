export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text) {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'tr-TR';
  utterance.rate = 0.95;
  const voice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith('tr'));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

export function hush() {
  if (canSpeak()) window.speechSynthesis.cancel();
}
