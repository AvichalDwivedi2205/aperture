export async function enterFullscreen(element: HTMLElement = document.documentElement) {
  if (typeof document === "undefined") return false;
  if (document.fullscreenElement) return true;

  try {
    await element.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}

export async function exitFullscreen() {
  if (typeof document === "undefined" || !document.fullscreenElement) return;
  try {
    await document.exitFullscreen();
  } catch {
    // Ignore if the browser rejects exit.
  }
}

export function isFullscreenActive() {
  return typeof document !== "undefined" && Boolean(document.fullscreenElement);
}
