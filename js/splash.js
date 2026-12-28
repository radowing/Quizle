// The splash: the logo on an empty page while the app opens, breathing. It's in
// index.html, so it shows before any script runs; here it leaves.

import { $ } from './ui.js';
import { SPLASH_MAX_MS } from './config.js';

/** On a slow connection, give way to the loading screen after SPLASH_MAX_MS. */
export function limitSplash() {
  setTimeout(hideSplash, SPLASH_MAX_MS);
}

/** Fades into the app. Does nothing the second time. */
export function hideSplash() {
  const splash = $('splash');
  if (!splash || splash.classList.contains('splash--done')) return;
  splash.addEventListener('animationend', e => {
    if (e.target === splash) splash.remove(); // not when the logo's own animation ends
  });
  splash.classList.add('splash--done');
}
