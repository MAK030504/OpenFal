// The illustrations ship with this app. None of these examples claims to be an endpoint result.
export const scenes = [
  ['seamless', 'Silver sardines, lemon halves, red chillies and blue tiles in strict rows'],
  ['amber-dunes', 'Tiny brass camels crossing dunes of turmeric, paprika and cinnamon'],
  ['night-crossing', 'A zebra on a night crossing, its black stripes sliding off onto the road'],
  ['pose', 'Seven acrobats in seven colors, stacked in a tower that leans to one side'],
  ['interior', 'A living room covered in pink carpet, with a single lime green chair'],
  ['cover', 'A blue glass saxophone filled with water and two living goldfish'],
  ['after-hours', 'Vintage convertible knitted from orange wool, one loose thread on the floor'],
  ['video-clean', 'A crown splash of bright blue ink in front of a white backdrop'],
  ['game-intro', 'A suit of medieval armor knitted from thick silver yarn, lime backdrop'],
  ['product-shot', 'Running shoes grown from moss, clover and small white flowers'],
  ['emoji', 'A wooden crate of lemons, each with a different face carved in its peel'],
]
export function promptsFor(model) {
  if (!model.input?.properties?.prompt) return []
  return scenes
    .map(([scene, text], i) => {
      const prompt = /to-video/.test(model.category)
        ? [
            'Slowly move the camera closer while the light shifts across the scene.',
            'Track to the right as the subject turns toward the light.',
            'Hold the framing steady and animate a light breeze.',
          ][i % 3]
        : model.category === 'image-to-image'
          ? [
              'Shift the light to a soft golden sunset, keeping the composition intact.',
              'Make a pen and ink drawing with fine blue hatching.',
              'Give the image a cool rim light and a matte black background.',
            ][i % 3]
          : text
      return { scene, prompt }
    })
    .slice(0, model.category === 'text-to-image' ? scenes.length : 3)
}
