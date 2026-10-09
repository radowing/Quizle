# Icon Pack Architecture & Handoff Plan

## Context
We have transitioned Quizle's icons to a scalable, lightweight **SVG Spritesheet Architecture**. This allows the user to rotate between different icon packs (e.g., emojis, `sketch`, `2-tone`) dynamically without reloading the page. The architecture relies on an `EMOJI_MAP` in `js/icons.js` as the source of truth for keys, and dynamically renders `<use href="assets/packs/{pack}.svg#icon-{key}">`.

## Current State & Recent Changes
1. **Packs Available**: `emoji`, `sketch`, `2-tone-color`, and `2-tone` (in that rotation order).
2. **2-Tone Pack Created**: A new `2-tone` pack was programmatically assembled from raw Phosphor SVGs.
3. **2-Tone-Color Pack Created**: We duplicated `2-tone.svg` to create `2-tone-color.svg`, where we programmatically stripped all `opacity="0.2"` and mapped `fill` and `stroke` attributes to precise hardcoded hex color themes per icon. 
4. **Button Icon Badges**: We added a dark translucent circular background to icons inside colored action buttons in `css/style.css` so they never get lost against the background.
5. **Terminology Update**: The style toggle button has been renamed from `wand` to `sparkles`.
6. **Medal Generations**: Medals use a shared base SVG. In `2-tone-color.svg`, their `opacity` attributes were stripped to use solid 2-tone colors (`#eab308`/`#fef08a`, etc).

## Critical Lessons & Rules for the Next Agent (Phosphor SVGs)
The user will provide the raw SVGs for the next pack in another text file (similar to `2-tone.txt`). When parsing and building the next spritesheet, you **must strictly adhere to these rules**:

1. **The "Vanishing Shape" Bug (Fill Inheritance)**:
   - Our global SVG wrapper in `getIcon(key)` enforces `<svg fill="none">` to prevent strokes from inheriting default black fills. 
   - **The Problem:** Phosphor SVGs often contain "solid" shapes (like `<circle cx="..." cy="..." r="12"/>`) that lack a `fill` attribute, relying on standard SVG behavior to default to `#000000`. Inside our architecture, they inherit `fill="none"` and turn invisible!
   - **The Solution:** When processing raw SVGs, you **must** sweep every shape tag (`path`, `circle`, `rect`, `polygon`, `ellipse`, `line`, `polyline`). If the tag lacks a `fill="..."` attribute, you must explicitly inject `fill="currentColor"` into it before saving the spritesheet.
   
2. **Duotone Colors (`opacity="0.2"`)**:
   - Phosphor's duotone SVGs use `opacity="0.2"` to create their backdrop shapes.
   - To make these respond to CSS text colors properly, you must locate elements with `opacity="0.2"` and inject `fill="currentColor"` so they become `<path ... fill="currentColor" opacity="0.2"/>`. (Except for the Medals, which have custom hex colors).
   
3. **Regex / String Split Gotchas**:
   - When parsing user-provided text files (e.g. `key: <svg xmlns="http://...">`), do not blindly split lines by the `:` character without a limit or constraint! The string `xmlns="http://..."` contains a colon, and splitting blindly will fragment the SVG XML, leading to an entirely broken spritesheet that the browser refuses to render.

4. **currentColor Button Inheritance (The Trophy Bug)**:
   - For SVGs that use `currentColor`, ensure the HTML wrapper (like a `<button>`) explicitly specifies a `color` in CSS (e.g., `color: var(--clr-text-muted)`). Otherwise, the button falls back to the browser's default black text, and the SVGs will permanently appear black and fail to adapt to light/dark mode themes.

## Workflow to Add the Next Pack
1. **Receive Data**: The user will provide a text file containing keys mapped to raw Phosphor SVGs.
2. **Build Spritesheet**: Write a python script to parse the file and assemble `<symbol id="icon-{key}" viewBox="0 0 256 256">`.
3. **Apply the Golden Rules**:
   - Append `fill="currentColor"` to any shape missing a `fill`.
   - Append `fill="currentColor"` to elements with `opacity="0.2"`.
   - Colorize the medals accordingly.
4. **Register**: Add the new pack name to `window.AVAILABLE_PACKS` in `js/icons.js`.
5. **Verify**: Open `icon-preview.html` in the browser, cycle to the new pack, and confirm every tiny dot, circle, and shape renders visibly and takes on the correct colors.
