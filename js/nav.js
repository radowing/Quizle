// Moving between screens through the browser's history, so that the phone's
// back button and the arrows on the page do the same thing.
//
// The first entry is home: the start screen or today's results, whichever
// applies. Every screen opened from there adds an entry that says what it
// shows, { view, depth, …details }, and going back shows the entry below.

const HOME = { view: 'home', depth: 0 };

let views  = {};       // view name → function that shows it, given its entry
let onBack = () => {}; // called whenever the browser moves through the entries

/** The entry on show. */
export const currentEntry = () => history.state ?? HOME;

const show = () => {
  const entry = currentEntry();
  views[entry.view](entry);
};

/** Opens a view on top of the current one. */
export function openView(view, details = {}) {
  const current = currentEntry();
  // Tapping the button of the screen that is already open only shows it again
  if (current.view !== view || details.panel !== current.panel) {
    history.pushState({ ...details, view, depth: current.depth + 1 }, '');
    window.scrollTo(0, 0);
  }
  show();
}

/** One step back, like the phone's button. */
export function goBack() {
  if (currentEntry().depth > 0) history.back();
  else show();
}

/** All the way back, from wherever this is. */
export function goToHome() {
  const { depth } = currentEntry();
  if (depth > 0) history.go(-depth); // popstate shows it
  else show();
}

export function initNav(options) {
  ({ views, onBack } = options);
  window.addEventListener('popstate', () => {
    onBack();
    show();
  });
  // The entries survive a reload, but the page always starts at home
  const { depth } = currentEntry();
  if (depth > 0) history.go(-depth);
}
