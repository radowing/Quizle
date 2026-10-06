# Quizle – Icon Design System & Agent Handover Guide

> **Purpose:**  
> This specification documents the visual language, technical constraints, and workflow for replacing all emojis in Quizle with custom SVG icons. Any agent working on this task must follow these exact principles to ensure zero aesthetic drift.

---

## 1. Visual Language: Option 3 — "Filled + Accent" (No Border)

1. **No Surrounding Enclosures:**  
   - Under no circumstances add a rounded-rect card, squircle tile, background disk, or bounding border around the icon.  
   - The glyph must float completely standalone within its viewBox.

2. **2-Tone Duotone Structure:**  
   - **Primary Tone:** Deep, saturated, thematic color used for strokes, outlines, and key solids (e.g., `#02a98f` for Geography, `#3088d2` for Science).  
   - **Secondary Accent:** Soft, pastel tint from the same color family (e.g., `#a8f2e1` for Geography, `#c4e3f5` for Science) filling the body/interior mass.  
   - **Contrast & Legibility:** The combination of a light interior mass and bold, saturated outlines guarantees high contrast and vibrant readability across **both Light mode** (`#ffffff`, `#f8f9fa`) and **Dark mode** (`#0f172a`, `#1c1c1a`).

3. **Stroke Weight & Proportions:**  
   - **Standard viewBox:** `0 0 24 24`
   - **Standard stroke weight:** `1.8px` (always with `stroke-linecap="round"` and `stroke-linejoin="round"` where appropriate).  
   - **Canvas margins:** Keep a ~2px padding buffer around glyph bounds (active artwork occupies ~`20×20px` inside the `24×24` canvas) to ensure zero stroke clipping at small scales.  
   - **Scalability:** Glyphs must be instantly legible from `16px` (in-game pills, tabs) up to `48px` (preview cards, banners).

---

## 2. Technical & Code Standards

1. **Semantic Vector Primitives:**  
   - Use clean, mathematically sound primitives (`<circle>`, `<ellipse>`, `<rect rx="...">`, `<line>`, `<polygon>`) and clean geometric `<path>` definitions. Never use messy auto-traced point clouds.
   - Do not specify fixed `width` or `height` attributes inside the raw SVG string itself; allow consumers and helper functions (like `getIcon(key, { size })`) to dynamically inject dimensions.

2. **Theme Agnosticism via SVG Masks & Clips:**  
   - Never hardcode background-dependent colors (like solid `#ffffff`) to fake cutouts.  
   - Use `<mask id="...">` or `<clipPath id="...">` so negative spaces remain truly transparent in both Light and Dark themes.  
   - Always prefix mask and clip IDs semantically to avoid collision (e.g., `id="atom-mask"`, `id="globe-clip"`).

3. **Code Formatting:**  
   - Clean, human-readable indentation with semantic group tags (`<g>`) separating fill layers from stroke/detail layers.  
   - Keep files easily maintainable and version-control friendly.

---

## 3. Workflow & File Architecture

1. **Prototyping & Staging:**  
   - File: `icon-preview.html`  
   - Contains placeholder slots for each icon to be created (16 Category icons, 12 UI icons).  
   - As each icon is designed, it is placed directly into its corresponding `.icon-box` slot.  
   - Test both Light and Dark mode using the toggle button on the preview page (`http://localhost:3000/icon-preview.html`).

2. **Production Registry:**  
   - File: `js/icons.js`  
   - Central registry object `ICONS = { ... }` where approved SVGs live.  
   - Helper functions `getIcon(key, opts)` and `getCategoryIcon(name, opts)` inject size and CSS classes dynamically.

3. **Reference Visuals:**  
   - Draft comparison: `icon_style_comparison.md` (specifically **Row 3: Filled + Accent**, ignoring the squircle card border).

---

## 4. Current Icon Status

| Category Icon | Status | Primary Hue | Accent Tint | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Geography** | Completed | `#02a98f` (Emerald/Teal) | `#a8f2e1` (Mint) | Sphere with clipped meridian ellipse & parallel lines |
| **Science** | Completed | `#3088d2` (Cobalt Blue) | `#c4e3f5` (Ice Blue) | 3 symmetric orbital ellipses, masked central core, nucleus |
| **Movies** | Completed | `#e23d44` (Crimson Red) | `#ffcfcf` (Soft Pink) | Open tilted clapperboard with alternating chevron stripes |
| **History** | Next up | TBD | TBD | Classical temple / columns glyph |
| **Music** | Pending | TBD | TBD | Beamed musical notes glyph |
| **Technology** | Pending | TBD | TBD | Microchip / processor glyph |
| **Sports** | Pending | TBD | TBD | Ball / soccer glyph |
| **Nature & Animals** | Pending | TBD | TBD | Leaf / flora glyph |
| **Food & Drinks** | Pending | TBD | TBD | Utensils / plate glyph |
| **Art & Culture** | Pending | TBD | TBD | Artist palette glyph |
| **TV & Series** | Pending | TBD | TBD | Retro television / display glyph |
| **Mythology** | Pending | TBD | TBD | Lightning bolt glyph |
| **Famous People** | Pending | TBD | TBD | Star glyph |
| **General Knowledge**| Pending | TBD | TBD | Lightbulb glyph |
| **Animals** | Pending | TBD | TBD | Paw print glyph |
| **Video Games** | Pending | TBD | TBD | Gamepad controller glyph |
