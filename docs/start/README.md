# Choose where to create

**Use the best model for my computer** checks the machine through the desktop launcher. If the recommended model is available you can start immediately. Otherwise OpenFal shows the download size first and progress after you choose to download it. On a phone, choose a browser tool or use a desktop computer for local GPU models.

**Choose a model** opens installed choices, the model directory, three provider shortcuts and the Colab handoff. If your desktop ZIP includes **Start with provider**, open it for a private, one-session prompt. The `studio-2026.12.29` ZIPs predate that shortcut. The [source launcher](../../README.md#provider-keys) offers the same prompt. Use the arrow keys, press Enter and paste your key into the masked launcher prompt. The app highlights that service. A key being present does not verify billing or available credit. Only run a paid model when you want to use the provider. No key belongs in the public page.

| First visit | 1440 × 900 | 390 × 844 |
| --- | --- | --- |
| Automatic | [Desktop](automatic-1440.jpg) | [Phone](automatic-390.jpg) |
| Manual | [Desktop](manual-1440.jpg) | [Phone](manual-390.jpg) |
| Provider | [Desktop](provider-1440.jpg) | [Phone](provider-390.jpg) |

## Screen review

The public [home page](https://fal.ai/) uses a wide illustrated hero with top-level navigation on desktop and a compact bar on mobile. The service leads to account setup. OpenFal keeps its own homepage illustration visible behind the local model chooser. The initial review exposed an empty route into the model directory for people looking for a specific provider. Direct provider actions now lead to the matching Playground. The local shortcut starts through [Clack](https://github.com/bombshell-dev/clack) under the MIT license. Only the service name and configured status reach the chooser.

The automatic and manual states were reviewed side by side with the home page at both widths. The 510 px dialog contracts to the phone viewport. On mobile the desktop download now describes where it runs and browser tools are immediately available. Manual model choices, Colab and the provider section stack above Advanced. No command, pairing secret or file list needs to be read to reach them. Our original media, device controls and absence of account or cookie controls are intentional.

Run `npm run build && npx playwright test start-choice.spec.js desktop.spec.js landing.spec.js playground.spec.js` and `node --test runtime/tests/provider-prompt.test.mjs runtime/tests/launcher.test.mjs`. The tests use placeholder input and intercepted provider responses. No generation starts when the chooser opens. The mobile capture uses a narrow viewport and iPhone device hints in desktop Chromium.
