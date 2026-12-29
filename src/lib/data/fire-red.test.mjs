// Run with node --test src/lib/data/fire-red.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const { fr } = JSON.parse(read('./routes.json'))
const areas = fr.filter((entry) => entry.type === 'route')
const species = JSON.parse(read('../../routes/api/pokemon.json/_pokemon.json'))
const dex = new Map(species.map((p) => [p.alias, p]))
const sprites = read('../../routes/assets/[resource].css/_pokemon.css')

function checkArea(name, expected) {
  const area = areas.find((r) => r.name === name)
  assert.ok(area, 'Missing area ' + name)
  for (const id of expected) {
    assert.ok(area.encounters.includes(id), name + ' is missing ' + id)
  }
}

test('FireRed suggestions use exact Pokédex aliases and have sprites', () => {
  // The selector looks up results by the original key after resolving aliases.
  for (const { name, encounters } of areas) {
    assert.ok(encounters?.length, name)
    assert.equal(new Set(encounters).size, encounters.length, name)
    for (const id of encounters) {
      const p = dex.get(id)
      assert.ok(p?.canEncounter, name + ' has an invalid encounter ' + id)
      assert.ok(p.imgId && p.types.length && p.baseStats && p.evoline, id)
      assert.ok(sprites.includes('.pkm.pkm-' + p.sprite + ' {'), id)
    }
  }
})

test('Kanto includes both Nidoran, gifts, trades and water encounters', () => {
  checkArea('Route 2', ['mr-mime'])
  checkArea('Route 3', ['nidoran-f', 'nidoran-m'])
  checkArea('Route 5', ['nidoran-f'])
  checkArea('Celadon City', ['eevee', 'koffing', 'grimer', 'magikarp', 'psyduck'])
  checkArea('Saffron City', ['lapras'])
  checkArea('Safari Zone', ['nidoran-f', 'nidoran-m', 'chansey', 'scyther', 'rhyhorn'])
  checkArea('Power Plant', ['electrode'])
  checkArea('Cinnabar Island', ['tangela', 'seel', 'shellder', 'aerodactyl'])
  for (const route of [19, 20, 21]) checkArea('Route ' + route, ['seadra'])
})

test('Sevii encounters have independent locations and unique save keys', () => {
  assert.equal(new Set(areas.map((r) => r.name)).size, areas.length)
  checkArea('Kindle Road', ['ponyta', 'meowth'])
  checkArea('Mt. Ember', ['moltres', 'slugma'])
  checkArea('Cape Brink', ['golduck'])
  checkArea('Berry Forest', ['hypno'])
  checkArea('Three Isle Port', ['dunsparce'])
  checkArea('Icefall Cave', ['delibird', 'lapras'])
  checkArea('Water Labyrinth', ['togepi'])
  checkArea('Pattern Bush', ['heracross'])
  checkArea('Sevault Canyon', ['larvitar'])
  checkArea('Tanoby Chambers', ['unown'])
})
