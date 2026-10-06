# Quizle – Icon Design System & Agent Handover Guide

> **Purpose:**  
> This specification documents the visual language, technical constraints, and workflow for replacing all emojis in Quizle with custom SVG icons. Any agent working on this task must follow these exact principles to ensure zero aesthetic drift.

---

## 1. Visual Language: Option 3 — "Filled + Accent" (No Border)

1. **No Surrounding Enclosures:**  
   - Under no circumstances add a rounded-rect card, squircle tile, background disk, or bounding border around the icon.  
   - The glyph must float completely standalone within its viewBox.

2. **2-Tone Duotone Structure:**  
   - **Primary Tone:** Deep, saturated, thematic color used for strokes, outlines, and key solids (e.g., `#0d9488` for Geography, `#2563eb` for Science).  
   - **Secondary Accent:** Soft, pastel tint from the same color family (e.g., `#ccfbf1` for Geography, `#bfdbfe` for Science) filling the body/interior mass.  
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
| **Geography** | Completed | `#0d9488` | `#ccfbf1` | Solid globe with grid lines |
| **Science** | Completed | `#2563eb` | `#bfdbfe` | Thick-orbit atom with filled nucleus |
| **Movies** | Completed | `#ef4444` | `#fca5a5` | Solid clapperboard with light stripes |
| **History** | Completed | `#d97706` | `#fde68a` | Solid columns with pediment |
| **Music** | Completed | `#7c3aed` | `#c4b5fd` | Solid beamed double note |
| **Technology** | Completed | `#0891b2` | `#67e8f9` | Solid chip body with pins |
| **Sports** | Completed | `#16a34a` | `#22c55e` | Solid ball with pentagon stitching |
| **Nature & Animals** | Completed | `#16a34a` | `#4ade80` | Solid filled teardrop leaf |
| **Food & Drinks** | Completed | `#ea580c` | `#f97316` | Solid fork and knife |
| **Art & Culture** | Completed | `#ec4899` | `#7c3aed` | Filled palette with vivid paint dots |
| **TV & Series** | Completed | `#4338ca` | `#818cf8` | Solid TV body with screen and play caret |
| **Mythology** | Completed | `#ca8a04` | `#fde68a` | Solid 2-tone lightning bolt |
| **Famous People** | Completed | `#b45309` | `#fde68a` | Solid 2-tone five-point star |
| **General Knowledge**| Completed | `#c2410c` | `#fed7aa` | Solid filled lightbulb |
| **Animals** | Completed | `#92400e` | `#b45309` | Solid paw print |
| **Video Games** | Completed | `#6d28d9` | `#c4b5fd` | Solid game controller with d-pad and buttons |

---

## 5. UI Icons Status

| UI Icon | Status | Details |
| :--- | :--- | :--- |
| **Streak (Flame)** | Completed | `#f97316` primary, `#ffedd5` inner core |
| **Trophy** | Completed | `#eab308` stroke, `#fef08a` fill |
| **Medals (Gold, Silver, Bronze)** | Completed | Custom medals matching rank colors with crisp geometric edges |
| **User Profile** | Completed | Solid `#8b5cf6` with `#c4b5fd` detail |
| **Sparkle/Wand** | Completed | `#fef08a` stars with `#eab308` borders |
| **Actions (Play, Share, Back)** | Completed | Thick geometric vectors mimicking standard UI glyphs |
| **App State Toggles** | Completed | Sun (`theme_light`) and moon (`theme_dark`) matching exact sizing |
