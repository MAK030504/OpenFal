// The illustrations ship with this app. None of these examples claims to be an endpoint result.
export const scenes = [
  ['seamless', 'A white lighthouse on dark rocks, turquoise sea and late afternoon light'],
  ['amber-dunes', 'A solitary traveler between amber dunes, low sunlight and a long shadow'],
  ['night-crossing', 'A pedestrian on a rainy street, neon shop signs reflected in puddles'],
  ['pose', 'Sculpted portrait in violet light, a starry backdrop and sharp rim lighting'],
  ['interior', 'An indigo reading chair beside a tall window, late evening interior'],
  ['cover', 'An astronaut floating beside an enormous blue planet with thin rings'],
  ['after-hours', 'Orange pickup on a coastal road in fog, headlights reflected in wet asphalt'],
  ['video-clean', 'Snowy mountain ridge in morning light, pale sky and violet shadows'],
  ['game-intro', 'A traveler inside a lime green tunnel of concentric lights'],
  ['product-shot', 'Square amber perfume bottle on a stone plinth against a teal backdrop'],
  ['emoji', 'Tiny pink paper robot on a tiled floor in a pastel courtyard'],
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
