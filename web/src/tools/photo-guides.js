// Original examples exported in the browser editors, with a shared page structure.
export const guides = {
  'image-upscaler': {
    label: 'Image detail',
    heading: 'More pixels for the places that need them.',
    tipsTitle: 'Keep the edges clear.',
    examples: [
      [
        'after-hours',
        'Resolution',
        'Compare an enlarged night scene',
        'Move the divider across the buildings. The browser model enlarged this 180 × 192 image to 540 × 576, reconstructing the brightness of the fine lines.',
      ],
      [
        'studio-arc',
        'Contrast',
        'Check the bright outlines',
        'A thin rim against a dark surface makes a useful test. Compare both sides at the same scale and watch for rough edges or pale halos.',
      ],
      [
        'headshot',
        'Faces',
        'Inspect portraits before sharing',
        'Zoom in on the eyes, lips and hair. The model estimates missing detail. A larger version can look convincing even when small features have changed.',
      ],
      [
        'poster',
        'Print',
        'Plan a size for the final layout',
        'Multiply the print width in inches by the resolution your printer needs. Check the actual dimensions in the exported PNG before sending a file to print.',
      ],
    ],
    steps: ['Start with a small photo', 'Choose the enlargement', 'Check the fine lines'],
    action:
      'Pick Browser AI for a threefold enlargement, use a conventional resize or send a twofold job to Real-ESRGAN on a paired computer.',
    tips: [
      ['Use the original', 'Choose a camera file over a screenshot of a compressed preview.'],
      ['Check at full size', 'Compare a patch of texture at 100% before printing.'],
      ['Watch for halos', 'Use browser resize if an already sharp edge develops a light rim.'],
      ['Leave room for alpha', 'Use PNG to retain the transparent parts of a logo.'],
    ],
    faq: [
      [
        'How do I enlarge a picture without a GPU?',
        'Choose Browser AI and press Apply. It runs on this device, even without dedicated graphics.',
      ],
      [
        'Does every scale run a model?',
        'Browser resize resamples existing colors. Browser AI and local Real-ESRGAN use learned upscaling.',
      ],
      [
        'Can I make the result four times larger?',
        'Choose 4× browser resize. The AI option built into this page enlarges each dimension by three.',
      ],
      [
        'Which size fits the browser model?',
        'Use up to 2.2 megapixels and 2,730 pixels on either side for 3×. Reduce a larger file in Image Resizer first.',
      ],
      [
        'Will it reconstruct missing words?',
        'It can improve edges but cannot verify missing text. Compare lettering carefully.',
      ],
    ],
  },
  'background-remover': {
    label: 'Transparent PNGs',
    heading: 'Keep the subject and clear the background.',
    tipsTitle: 'Refine the outline.',
    examples: [
      [
        'product-shot',
        'Products',
        'Photograph a bottle once',
        'Slide across the product to see the tabletop and wall disappear. Put the transparent PNG on a different color for each product page.',
      ],
      [
        'headshot',
        'Portraits',
        'Check the detail around hair',
        'Look closely at the edge of the hair and the neckline. Try reducing the edge trim to keep a little more of a soft outline.',
      ],
      [
        'figurine',
        'Objects',
        'Pick out a small foreground figure',
        'A strong silhouette helps separate a small toy from its surroundings. Crop away competing subjects if the automatic selection keeps the wrong object.',
      ],
      [
        'product-shot',
        'Reusing a cutout',
        'Try a different background',
        'Compare the same transparent bottle over two colors. Save the cutout to Assets to reuse it in a new design.',
        'backdrop',
      ],
    ],
    steps: ['Pick the subject', 'Fine-tune the edge', 'Save a cutout'],
    action:
      'Choose People & objects for the main subject or Portrait for a person. Apply the edit, then drag across the image to check the transition.',
    tips: [
      ['Separate colors', 'Choose a background that contrasts with the subject.'],
      ['Soften shadows', 'Use diffuse light to reduce dark shapes behind the subject.'],
      ['Keep fine strands', 'Move Edge trim left if soft hair starts disappearing.'],
      ['Use a simple frame', 'Crop out competing people before making a profile picture.'],
    ],
    faq: [
      [
        'Can I remove a background around a product?',
        'Yes. The automatic subject finder handles objects and people. A single distinct foreground works best.',
      ],
      [
        'Which model works for portraits?',
        'Try the automatic option first. Portrait uses MediaPipe to separate people specifically.',
      ],
      [
        'Why is there a checkerboard?',
        'It marks transparent pixels. The squares disappear when you place the PNG over another image.',
      ],
      [
        'How do I keep fine details?',
        'Reduce the trim and reapply. Glass and very fine hair may still need manual cleanup.',
      ],
      [
        'Can this find several objects?',
        'The model predicts prominent foreground shapes. Crop or separate the objects first for more control.',
      ],
    ],
  },
  'image-extender': {
    label: 'Canvas expansion',
    heading: 'Make space around the original picture.',
    tipsTitle: 'Make edges blend.',
    examples: [
      [
        'interior',
        'Landscape',
        'Fit a room into a wide header',
        'The complete picture sits inside a wider canvas. Blurred margins carry the light and colors outward without cutting into the original.',
      ],
      [
        'amber-dunes',
        'Portrait',
        'Give the horizon more sky',
        'Change the frame to a tall shape. Move the image toward the bottom to leave space for a title or a short caption above it.',
      ],
      [
        'product-shot',
        'Product photography',
        'Leave space beside the product',
        'Use a solid brand color for an even backdrop or blur the edges to match the colors of a product shot.',
      ],
      [
        'studio-arc',
        'Story format',
        'Prepare a tall version for a phone',
        'Try a vertical frame and compare it with the source. Each example here uses the browser blur option. Choose Generate to create new scenery on your computer.',
      ],
    ],
    steps: ['Choose a picture', 'Make room for new edges', 'Review the frame'],
    action:
      'Set a different aspect ratio. Use the position controls, choose a fill, then press Apply. Local AI also needs a short description of the new space.',
    tips: [
      ['Change shape', 'A frame with the original proportions leaves no extra border.'],
      ['Plan the empty space', 'Shift the photo toward the side opposite your headline.'],
      ['Describe the background', 'Mention the lighting and the surface around the subject.'],
      ['Protect the center', 'Compare the middle of the new version to your original.'],
    ],
    faq: [
      [
        'How can I fit a portrait into a wide header?',
        'Choose a horizontal preset and adjust the horizontal position. Apply a blur, solid color, transparency or local AI.',
      ],
      [
        'Does extending the frame crop my photo?',
        'The whole original fits inside the new frame. Its size can change to fit your dimensions.',
      ],
      [
        'Will this make new scenery?',
        'Choose Generate on my computer. Local Z-Image Turbo paints the margins using your description and a reduced reference.',
      ],
      [
        'What can I use without a model?',
        'Blur spreads the colors around your photo. Color creates a plain margin. Transparent leaves it blank.',
      ],
      [
        'Why did nothing change?',
        'Select a frame with different proportions from the original. A larger version at the same ratio has no margins.',
      ],
      [
        'How wide can a generated frame be?',
        'Use between 1:2 and 2:1 for a local model. The browser fills accept wider shapes.',
      ],
      [
        'Does the local model replace the center?',
        'The editor applies generated pixels only in the new margins and keeps the fitted source photo on top.',
      ],
      [
        'Can I choose an exact color?',
        'Select Color in the Fill menu and open the swatch. The chosen value fills the extra space.',
      ],
    ],
  },
  'resize-image': {
    label: 'Custom dimensions',
    heading: 'Keep the important part in every crop.',
    tipsTitle: 'Small adjustments for a cleaner crop.',
    examples: [
      [
        'pose',
        'Square',
        'Balance a profile picture',
        'A square frame leaves a predictable margin around the subject. Adjust the horizontal and vertical position before saving.',
      ],
      [
        'new-angle',
        'Portrait',
        'Place the focal point in a taller frame',
        'A 4:5 crop gives a portrait more vertical space. Check the top and bottom edges to keep faces and details inside the frame.',
      ],
      [
        'product-shot',
        'Wide banner',
        'Fit a photo into a page header',
        'A wide layout can cut off the top or base of an object. Adjust the vertical position to decide what stays visible.',
      ],
      [
        'outfit',
        'Mobile',
        'Try a full-height story',
        'A 9:16 export fits a tall phone. Preview the sides of the crop and leave space where navigation or captions may appear.',
      ],
    ],
    steps: ['Start from a file', 'Adjust the crop', 'Export your size'],
    action:
      'Pick a preset or type a width and height in pixels. Drag the crop and zoom in. Pick PNG, JPEG or WebP, then check the encoded file size.',
    tips: [
      ['Think in pixels', 'Use the exact dimensions of the final layout.'],
      ['Allow a safe area', 'Keep details away from corners and text overlays.'],
      ['Avoid repeated edits', 'Resize directly from the highest quality original.'],
      ['Inspect the file', 'Open the downloaded file at its actual pixel size.'],
    ],
    faq: [
      [
        'Does changing shape stretch the picture?',
        'The image keeps its proportions and fills the frame. Overflow is cropped.',
      ],
      [
        'How do I keep the full photo?',
        'Use Image Extender to add space around the source or enter dimensions in the original aspect ratio.',
      ],
      [
        'Can I specify an exact size?',
        'Enter width and height in pixels, from 16 to 8,192 per side with at most 20 megapixels in total.',
      ],
      [
        'Can I change the center of the crop?',
        'Move Horizontal position or Vertical position, then apply. A slider only changes a side that has extra image area.',
      ],
      [
        'Will this add missing detail?',
        'Browser resizing uses image interpolation. Try Image Upscaler to estimate additional detail.',
      ],
      [
        'How can I resize by a percentage?',
        'Multiply both dimensions by the percentage divided by 100. Enter the rounded sizes in the custom fields.',
      ],
      [
        'Can I use a transparent logo?',
        'Upload a PNG with transparency and choose PNG for the result to keep the alpha channel.',
      ],
    ],
  },
}
