// Keeps a page at its own size. Import it on a page that fills the screen, where pinching would only shrink or crop it.
// Phones listen to different things: the style is the standard way, the gesture events are Safari's own.
document.documentElement.style.touchAction = 'pan-x pan-y';
for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, e => e.preventDefault(), { passive: false });
