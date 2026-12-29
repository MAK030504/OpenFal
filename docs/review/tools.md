# Tool directory review

Compared [the public tools directory](https://fal.ai/tools) and [the local directory](https://imagine-art.github.io/OpenFal/#tools) at 1440 × 900 and 390 × 844, including the content below the fold. [Desktop screenshot](tools-1440.jpg) · [Phone screenshot](tools-390.jpg)

The initial mobile hero ended at 633 px and put its actions side by side. The reference ends at 810 px. Both actions now fill the phone width, the first starting at 628 px against the reference’s 629. At desktop width the first action starts at 905 px on both pages. The two groups retain eight items each, in the same order as the public directory.

The previous white developer section lacked its dark panel. The new panel separates model lookup and key management. Its actions stack on phones. The six keyboard-accessible answers now have a plus or minus aligned on the right. The directory now shares the same linked footer as Home. That replaces the separate blue banner and short footer.

The nine named generator pages are top-level public links. The four photo editors and three general video tools live at public URLs under `/tools`. All 16 use the same local hash prefix for deep links on Pages. OpenFal describes its own execution options and does not advertise the other platform’s promotions or credits.

Run `npm run build && npx playwright test tool-directory.spec.js generators.spec.js` to verify both widths, the eight section positions, announcement dismissal, FAQ, navigation, 16 unique links, nine generator forms and return navigation. Hosted submissions in these tests use intercepted responses.
