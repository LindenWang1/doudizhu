/** Keeps a copy of the game on the device once it has finished loading. Only the published game does this. */
export function saveForOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const save = () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`).catch(() => undefined)
  if (document.readyState === 'complete') save()
  else addEventListener('load', save, { once: true })
}
