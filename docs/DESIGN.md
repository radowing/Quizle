# Buttons and links

Which style a new action gets. Reuse these classes before writing new CSS.

| Style | Class | Use it for | Examples |
| --- | --- | --- | --- |
| Filled | `.btn .btn--primary`, `.btn--gold` | The reason the screen exists | Start, Share, Save to Leaderboard, Confirm |
| Outlined | `.lb-past-btn` | Useful, but secondary: more content if you want it | Past Leaderboards |
| Dashed | `.save-create-btn` | Adding something that isn't in the list above it | + New player |
| Round icon | `.lb-btn`, `.back-btn` | Navigation, always in the same place | Back, statistics, leaderboard, settings |
| Text link | `.save-switch-link`, `.settings-link` | A way out for the few people the screen doesn't fit, or a rare action in the settings | Not on the list? Sign in by name, Sign out |
| Switch | `.settings-switch` | Turning one thing on or off, in the settings | Daily reminder |

To pick between equal options (Light or Dark), use the settings' segmented control (`.settings-theme`), not a switch.

## Choosing

Take the first one that fits:

1. **Is it why the screen exists?** Filled. Aim for one per screen. When two really are equal (Share and Save on the results), give them different colours.
2. **Does it go back to the previous screen?** The round back button, top left.
3. **Does it add an item to a list?** Dashed, below the list.
4. **Is it an alternative that few people need?** A text link, last in the panel, under the main button. Word it as a question and an action when it needs explaining: "Not on the list? Sign in by name". The whole line is in the accent colour, because all of it can be tapped, and is underlined on hover.
5. **Anything else that is useful but secondary?** Outlined.

## Always

- Filled and dashed buttons are at least 48px tall. Everything else that can be tapped has a tap area of at least 44px, except the account links in the settings (36px): they are rarely used, and at 44px their two rows drift apart.
- Spacing comes from the container's `gap` (20px in the save panels), not from margins on single elements.
- Text has a contrast of at least 4.5:1 in light and dark, on hover too. White text never goes on `--clr-accent`, which is light in the dark theme: use a fixed colour, or `--clr-on-accent` for the text.
- `tests/e2e/accessibility.spec.js` checks contrast on every screen. Add new screens and panels to it.
