# Image generator pages

Compared each public page with the corresponding OpenFal build in Chrome at 1440 × 900 and 390 × 844. The attached screenshots show only OpenFal. Public reference captures were local, with third-party artwork blocked.

| Public page | OpenFal route | Desktop and phone |
| --- | --- | --- |
| [MiniMax H3 Image](https://fal.ai/minimax-h3-image) | [Editor](https://imagine-art.github.io/OpenFal/#tools/minimax-h3-image) | [1440](minimax-h3-image-1440.jpg) · [390](minimax-h3-image-390.jpg) |
| [Kling Image 4](https://fal.ai/kling-image-4) | [Editor](https://imagine-art.github.io/OpenFal/#tools/kling-image-4) | [1440](kling-image-4-1440.jpg) · [390](kling-image-4-390.jpg) |
| [MAI Image 2.7](https://fal.ai/mai-image-2.7) | [Editor](https://imagine-art.github.io/OpenFal/#tools/mai-image-2.7) | [1440](mai-image-2-7-1440.jpg) · [390](mai-image-2-7-390.jpg) |

## Layout and controls

The earlier layouts had a compact ratio row, a small action beside it and three instructions below the editor. The revised layouts use a centered title, large input and output panels, three full-width ratio choices and an action underneath. A single column on phones keeps the result and example player below the inputs. The runner, quote and notebook controls have their own line. Title positions match at 336 px on desktop and 297 px on phones.

| Measured top in pixels | Public and local desktop | Public and local phone |
| --- | --- | --- |
| MiniMax prompt and Generate | 631 and 1065 | 551 and 985 |
| Kling prompt and Generate | 656 and 1090 | 571 and 1005 |
| MAI prompt and Generate | 656 and 1090 | 571 and 1005 |

All three local prompt boxes are 495 × 130 on desktop and 316 × 130 on phones. Public desktop boxes were one pixel wider. The Generate buttons are 52 px tall. No horizontal document scrolling is needed at either width.

| First guide section | Desktop, public → local | Phone, public → local |
| --- | --- | --- |
| MiniMax | 1980 → 1982 | 1965 → 1966 |
| Kling | 2005 → 2007 | 1985 → 1985 |
| MAI | 2005 → 2007 | 1985 → 1985 |

The MiniMax page includes three illustrated techniques, a settings table, four model operations including Highspeed, six example prompts and thirteen answers. The Kling and MAI pages include six techniques and eight sample prompts each. Kling explains multi-image series and reference edits with two operations and thirteen answers. MAI includes its two Flash routes beside the default operations, a two-image code example and eleven answers.

The player uses a [three-second OpenFal project](../real-runs/story.json) made from Mini Pixel Art and Kokoro. Its label identifies the actual source, and playback starts on demand. The launch links lead to model settings, editing and the API reference. The public product films and advertising are excluded. MiniMax examples use original still illustrations with editable prompts. The [private brief and local execution choices](ai-image-generator.md) are shared across all four editors. Individual headings, wrapping and the local brief affect the spacing of the final sections.

## Verification

Run `npm run build && npx playwright test tools-layout.spec.js`. The suite checks field geometry, section ordering and position, mobile overflow, playback, mute controls, reference routing, the code samples, FAQ panels and navigation. Playback uses the packaged project. The tests do not contact providers.

[Lit](https://github.com/lit/lit) renders the existing catalog and API adapters. [Lucide](https://github.com/lucide-icons/lucide) supplies the speaker and fullscreen icons. Native media playback keeps the example usable with browser controls, including touch and keyboard access. [Playwright](https://github.com/microsoft/playwright) runs the two viewport checks for each editor.

