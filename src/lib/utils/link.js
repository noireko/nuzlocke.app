import { toKebabCase } from '$lib/utils/string'
import { Expanded as Games } from '$lib/data/games.js'

export const toDb = id => `https://pokemondb.net/pokedex/${id}`.toLowerCase()
export const toDbLocation = (game, loc) => {
  const { region } = Games[game]
  if (!region) return null

  // These fishing areas do not have standalone Pokémon Database pages.
  // Keep the original city keys in saves, including their historical spelling.
  if (['red', 'blue', 'yel'].includes(game)) {
    if (loc === 'Cerulean Gym') return 'https://bulbapedia.bulbagarden.net/wiki/Cerulean_Gym'
    if (loc === 'Vermilion Harbor') return 'https://bulbapedia.bulbagarden.net/wiki/Vermilion_Port'
    loc = loc
      .replace('Vermillion City', 'Vermilion City')
      .replace('Fuschia City', 'Fuchsia City')
      .replace('Pokémon', 'Pokemon')
      .replace("Diglett's Cave", 'Digletts Cave')
  }

  const norm = toKebabCase(
    loc.replace(/Underground: /g, '')
  )

  return `https://pokemondb.net/location/${region}-${norm}`
}
