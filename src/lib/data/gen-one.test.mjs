// Run with node --test src/lib/data/*.test.mjs
// International Red, Blue and Yellow. Wild tables and NPC exchanges:
// https://github.com/pret/pokered/tree/master/data/wild
// https://github.com/pret/pokeyellow/tree/master/data/wild
// https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/encounters.csv
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const games = JSON.parse(read('./routes.json'))
const species = JSON.parse(read('../../routes/api/pokemon.json/_pokemon.json'))
const dex = new Map(species.map(p => [p.alias, p]))
const sprites = read('../../routes/assets/[resource].css/_pokemon.css')

for (const id of ['red', 'blue', 'yel']) {
  const areas = games[id].filter(r => r.type === 'route')
  const slots = new Map(areas.map(r => [r.name, r.encounters]))
  const yellow = id === 'yel'
  const has = (area, ...names) => {
    for (const name of names) {
      assert.ok(slots.get(area)?.includes(name), area + ' is missing ' + name)
    }
  }
  const exact = (area, names) =>
    assert.deepEqual(new Set(slots.get(area)), new Set(names), area)

  test(id + ' has all 25 routes, distinct save keys and valid encounter sprites', () => {
    assert.equal(slots.size, areas.length)
    for (let i = 1; i <= 25; i++) assert.ok(slots.has('Route ' + i))
    for (const [area, list] of slots) {
      assert.ok(list.length, area)
      assert.equal(list.length, new Set(list).size, area)
      for (const alias of list) {
        const p = dex.get(alias)
        assert.ok(p?.canEncounter && p.imgId > 0 && p.imgId <= 151, area + ' ' + alias)
        assert.ok(p.types.length && p.baseStats && p.evoline, alias)
        assert.ok(sprites.includes('.pkm.pkm-' + p.sprite + ' {'), alias)
      }
    }
  })

  test(id + ' keeps gifts, trades and static encounters in their locations', () => {
    exact('Starter', yellow ? ['pikachu'] : ['bulbasaur', 'charmander', 'squirtle'])
    has('Route 22', 'nidoran-f', 'nidoran-m')
    has('Route 2', 'mr-mime')
    has('Route 5', yellow ? 'machoke' : 'nidoran-f')
    has('Route 11', yellow ? 'dugtrio' : 'nidorina')
    has('Route 18', yellow ? 'parasect' : 'lickitung')
    for (const route of [12, 16]) has('Route ' + route, 'snorlax')
    has('Cerulean City', yellow ? 'bulbasaur' : 'jynx')
    has('Celadon City', 'eevee', 'porygon', 'magikarp')
    has('Saffron City', 'lapras', 'hitmonlee', 'hitmonchan')
    has('Cinnabar Island', 'omanyte', 'kabuto', 'aerodactyl', 'staryu')
    has('Power Plant', 'voltorb', 'electrode', 'zapdos')
    has('Seafoam Islands', 'articuno', 'zubat', 'slowpoke')
    has('Victory Road', 'moltres', 'zubat')
    has('Cerulean Cave', 'mewtwo', 'chansey', 'parasect')
    if (yellow) {
      has('Route 24', 'charmander')
      has('Mt. Moon', 'sandshrew')
      has('Pokémon Mansion', 'rattata', 'growlithe')
      has('Cerulean Cave', 'sandslash', 'gloom', 'weepinbell')
    } else {
      has('Cerulean Cave', 'kadabra', 'hypno', 'magneton', 'dodrio')
      has('Victory Road', 'marowak')
    }
  })

  test(id + ' distinguishes the fishing maps and the Safari Zone exclusives', () => {
    // The Route 4 channel has no fishing spot. The seller is at the Pokémon Center.
    // https://bulbapedia.bulbagarden.net/wiki/Kanto_Route_4
    exact('Route 4', ['magikarp', 'rattata', 'spearow', id === 'red' ? 'ekans' : 'sandshrew',
      ...(yellow ? ['mankey'] : [])])
    // https://bulbapedia.bulbagarden.net/wiki/Cerulean_Gym
    // https://bulbapedia.bulbagarden.net/wiki/Vermilion_Port
    const rods = ['poliwag', 'goldeen', 'magikarp']
    exact('Cerulean Gym', yellow ? rods : [...rods, 'psyduck', 'krabby'])
    exact('Vermillion City', [...rods, ...(yellow
      ? ['tentacool', 'horsea', 'squirtle'] : ['shellder', 'krabby', 'farfetchd'])])
    exact('Vermilion Harbor', [...rods, ...(yellow
      ? ['tentacool', 'shellder', 'staryu'] : ['krabby', 'shellder'])])
    has('Safari Zone', 'nidoran-f', 'nidoran-m', 'nidorina', 'nidorino',
      'rhyhorn', 'chansey', 'paras', 'parasect', 'kangaskhan')
    const safari = slots.get('Safari Zone')
    assert.equal(safari.includes('scyther'), id !== 'blue')
    assert.equal(safari.includes('pinsir'), id !== 'red')
    assert.equal(safari.includes('dragonair'), yellow)
  })
}
