# Icon Pack Architecture & Handoff Plan

## Context
We are upgrading the icon system in Quizle. Previously, all SVG icons were hardcoded inline as massive strings inside `js/icons.js`. We've transitioned to a scalable, lightweight **SVG Spritesheet Architecture**. This allows the user to rotate between different icon packs (e.g., emojis, default UI icons, and upcoming feature packs) dynamically without reloading the page.

## What Has Been Completed
1. **Spritesheet Migration**: 
   - Created `assets/packs/sketch.svg`.
   - Extracted all SVGs from `js/icons.js` and wrapped each one in a `<symbol>` tag with a unique ID (e.g., `<symbol id="icon-streak">`).
2. **Registry Refactoring (`js/icons.js`)**: 
   - Removed the `ICONS` object containing inline strings.
   - Setup global state: `window.AVAILABLE_PACKS = ['emoji', 'sketch']` and `window.ACTIVE_PACK`.
   - Updated `getIcon(key)` to dynamically fetch from the active pack using SVG `<use>` tags: 
     `<svg fill="none"><use href="assets/packs/{pack}.svg#icon-{key}"></use></svg>`.
   - **Important fix:** Added `fill="none"` to the `<svg>` wrapper to ensure strokes render correctly and don't inherit the SVG-standard default black fill.
3. **Dynamic UI Toggle**: 
   - Replaced the old emoji toggle logic in `js/app.js` (`initStyleToggle()`). Clicking the "wand" button now iterates `window.ACTIVE_PACK` through `AVAILABLE_PACKS` and automatically re-renders the UI icons and current screens.
4. **Icon Workspace / Preview Page**: 
   - Completely rewrote `icon-preview.html` to be a dynamic testing workspace.
   - It directly imports `icons.js`, dynamically loops through `EMOJI_MAP`, and renders all sizes (16, 24, 32, 48px).
   - The same rotating style toggle button is present here to test packs instantly.
   - Removed body color transitions to avoid lag when rendering native emojis.

## Next Steps for the New Agent
The foundation is perfectly laid out. The immediate next step is to **create the first feature icon pack**.

**Workflow to add a new pack:**
1. **Design**: Using the `ICON_DESIGN_SYSTEM.md` and `icon-preview.html` as references, decide on a theme (e.g., "Neon", "Pixel", "Line Art").
2. **Create the Spritesheet**: Create a new file in `assets/packs/` (e.g., `assets/packs/neon.svg`).
3. **Populate Symbols**: Populate it with `<symbol id="icon-{key}" viewBox="0 0 24 24">` for every single key found in `EMOJI_MAP` inside `icons.js`.
4. **Register**: Add the new pack name to `window.AVAILABLE_PACKS` in `js/icons.js`.
5. **Test**: Open `icon-preview.html` in a browser, click the wand button to rotate to the new pack, and verify that the design is consistent, readable at 16px, and visually stunning.
