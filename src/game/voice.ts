/** Say a play out loud with the browser's own voice. */
export function speak(text: string, lang: 'en' | 'zh') {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const line = new SpeechSynthesisUtterance(text)
  line.lang = lang === 'zh' ? 'zh-CN' : 'en-US'
  line.volume = 0.7
  window.speechSynthesis.speak(line)
}
