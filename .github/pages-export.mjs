// Static adapter for the SvelteKit version pinned in package-lock.json.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const out = '../_site'
const read = file => fs.readFileSync(file, 'utf8')
function emit(file, contents) {
  const target = path.join(out, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, contents)
}

export async function exportPages(builder) {
  const { base } = builder.config.kit.paths
  builder.rimraf(out)
  builder.writeClient(out)
  builder.writePrerendered(out, { fallback: 'index.html' })
  const shell = read(out + '/index.html')
  emit('404.html', shell)
  emit('.nojekyll', '')
  emit('LICENSE', read('../LICENSE'))

  // Directory indexes survive a direct visit or refresh without URL rewrites.
  for (const file of fs.readdirSync(out, { recursive: true })) {
    if (file.endsWith('.map')) fs.unlinkSync(out + '/' + file)
    if (file.endsWith('.html') && !['index.html', '404.html'].includes(file)) {
      emit(file.slice(0, -5) + '/index.html', read(out + '/' + file))
      fs.unlinkSync(out + '/' + file)
    }
  }
  for (const page of ['game', 'saves', 'box', 'graveyard', 'privacy-policy']) {
    emit(page + '/index.html', shell)
  }

  // Run the existing GET handlers at build time, including each game's patches.
  const server = pathToFileURL(path.resolve(builder.getServerDirectory()) + '/')
  const load = file => import(new URL(file, server))
  async function get(route, params = {}) {
    const { GET } = await load('entries/endpoints/' + route + '/_server.js')
    return GET({ params, url: new URL(route, 'https://localhost/') })
  }
  const games = Object.values(await load('chunks/games.js')).find(g => g.fr?.pid === 'fr')
  const routes = JSON.parse(read('src/lib/data/routes.json'))
  const dex = await (await get('api/pokemon.json')).text()
  emit('api/pokemon.json', dex)
  for (const [id, rows] of Object.entries(routes)) {
    emit('api/route/' + id + '.json', JSON.stringify(rows))
  }
  for (const game of [...Object.keys(games), 'all']) {
    const trainers = await get('api/_game_/trainers.json', { game })
    emit('api/' + game + '/trainers.json', (await trainers.text()) || '[]')
    if (game === 'all') continue
    const data = await get('api/pokemon/_game_.json', { game })
    assert(data.ok || data.status === 301, game)
    emit('api/pokemon/' + game + '.json', data.ok ? await data.text() : dex)
  }

  const items = (await get('assets/items.css')).body
  emit('assets/items.css', items)
  for (const id of Object.keys(games)) emit('assets/items/' + id + '.css', items)
  for (const resource of ['pokemon', 'badges', 'pokemon-blazingem', 'pokemon-radicalred']) {
    const css = await (await get('assets/_resource_.css', { resource })).text()
    emit('assets/' + resource + '.css', css.replaceAll('url(/assets/', 'url(' + base + '/assets/'))
  }

  for (const dir of ['leaders', 'logos']) {
    const prefix = 'assets/img/' + dir + '/'
    for (const file of fs.readdirSync('src/routes/' + prefix)) {
      if (/\.(png|webp)$/.test(file)) emit(prefix + file, fs.readFileSync('src/routes/' + prefix + file))
    }
  }
  for (const [id, { logo }] of Object.entries(games)) {
    for (const suffix of ['.webp', '.png', '-small.webp', '-small.png']) {
      const source = out + '/assets/img/logos/' + logo + suffix
      if (fs.existsSync(source)) emit('assets/img/logos/' + id + suffix, fs.readFileSync(source))
    }
  }
  for (const variant of ['base', 'shiny']) {
    const root = 'node_modules/pokemon-sprites/sprites/pokemon/' + (variant === 'shiny' ? 'shiny/' : '')
    for (const file of fs.readdirSync(root)) {
      if (file.endsWith('.png')) emit('assets/img/pokemon/' + variant + '-' + file, fs.readFileSync(root + file))
    }
  }

  assert(shell.includes(base + '/_app/'))
  assert(!shell.includes('googletagmanager'))
  for (const link of ['new/index.html', 'guides/fire-red/index.html', 'api/league/fr.fire.json',
    'assets/img/logos/fr-small.webp', 'assets/img/leaders/frlg-brock.png']) {
    assert(fs.existsSync(out + '/' + link), link)
  }
  const fr = JSON.parse(read(out + '/api/pokemon/fr.json'))
  const aliases = new Map(fr.map(p => [p.alias, p.imgId]))
  for (const { encounters = [] } of routes.fr) {
    for (const alias of encounters) {
      for (const variant of ['base', 'shiny']) {
        assert(fs.existsSync(out + '/assets/img/pokemon/' + variant + '-' + aliases.get(alias) + '.png'), alias)
      }
    }
  }
}
