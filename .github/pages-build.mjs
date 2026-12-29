// Run from the repository root with node .github/pages-build.mjs.
// Build in a disposable copy so the original server build stays available.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const base = process.env.PAGES_BASE_PATH ?? '/nuzlocke.app'
if (!/^(\/[\w.-]+)?$/.test(base)) throw new Error('Invalid Pages base path')
const work = fs.mkdtempSync('pages-build-')
const read = file => fs.readFileSync(path.join(work, file), 'utf8')
const write = (file, text) => fs.writeFileSync(path.join(work, file), text)
function patch(file, from, to) {
  const text = read(file)
  const next = text.replace(from, to)
  if (next === text) throw new Error('Review the Pages adaptation in ' + file)
  write(file, next)
}

function prepare() {
  for (const file of ['src', 'static', 'package.json', 'jsconfig.json', 'vite.config.js',
    'postcss.config.cjs', 'tailwind.config.cjs']) {
    fs.cpSync(file, path.join(work, file), {
      recursive: true,
      filter: name => !name.startsWith('src/routes/assets/img/pokemon/') &&
        !['audio', 'sitemap.xml', 'robots.txt'].includes(path.basename(name))
    })
  }
  fs.symlinkSync(path.resolve('node_modules'), path.join(work, 'node_modules'), 'dir')
  write('svelte.config.js', `
    import config from '../svelte.config.js'
    import { exportPages } from '../.github/pages-export.mjs'
    config.kit.paths = { base: ${JSON.stringify(base)} }
    config.kit.adapter = { name: 'github-pages', adapt: exportPages }
    export default config
  `)

  // Keep the menu readable even if the external pixel font is unavailable.
  patch('tailwind.config.cjs', "mono: 'VT323'", "mono: ['VT323', 'Courier New', 'Open Sans', 'monospace']")
  patch('src/lib/components/navs/NavHeading.svelte', "$page.url.pathname !== '/'",
    "$page.url.pathname.replace(/\\/$/, '') !== " + JSON.stringify(base))

  // Keep saves in the browser. Do not send telemetry to the upstream project.
  patch('src/app.html', /<!-- Google tag[\s\S]*?<\/html>/, '</html>')
  patch('src/app.html', /<meta\s+name="google-site-verification"[^>]*>/, '')
  const home = 'src/routes/(app)/+page.svelte'
  patch(home, ', trackData', '')
  patch(home, 'trackData()', '')
  patch(home, 'Math.round(Math.random() * 151)', '1 + Math.floor(Math.random() * 151)')
  const grave = 'src/routes/(app)/graveyard/+page.svelte'
  patch(grave, /import Audio from [^\n]+/, '')
  patch(grave, /,\s*showAudio = true;/, '')
  patch(grave, /(<Toggle id="fog"[^>]*>\s*<\/div>)[\s\S]*?\{#if showFog\}/, '$1\n      </div>\n      {#if showFog}')

  // Reuse the pure request handlers on demand, without a server or duplicated rules.
  patch('src/lib/components/Analysis/ModalController.svelte',
    /const fetchanalysis =[\s\S]*?\.then\(res => res.json\(\)\)/,
    `const fetchanalysis = async box => {
      const { POST } = await import('../../../routes/api/box/analysis.json/+server.js')
      const result = await POST({ request: { json: async () => ({ box }) } })
      return result.json()
    }`)
  patch('src/routes/(app)/new/+page.svelte',
    /fetch\(\x60\/api\/route\/generate\/.*\n\s*\.then\(\(res\) => res.text\(\)\)/,
    `import('../../api/route/generate/[gen].json/+server.ts')
      .then(({ GET }) => GET({ params: { gen: selectedGame.pid } }))
      .then(res => res.text())`)
  const drop = 'src/routes/drop/[id]/+page'
  fs.renameSync(work + '/' + drop + '.server.js', work + '/' + drop + '.js')
  patch('src/lib/utils/rewrites.js', '!building && !dev', 'false')
  patch('src/lib/utils/rewrites.js', 'if (shiny) return', "ext = 'png'\n  if (shiny) return")

  // Scope absolute app URLs to the repository, leaving external links and IDs intact.
  const manifest = JSON.parse(read('static/manifest.json'))
  manifest.start_url = manifest.scope = base + '/'
  write('static/manifest.json', JSON.stringify(manifest))
  if (!base) return
  for (const file of fs.readdirSync(work + '/src', { recursive: true })) {
    if (!/\.(js|svelte|html|md)$/.test(file)) continue
    const name = 'src/' + file
    const text = read(name)
    const next = text
      .replaceAll('](/guides/', '](' + base + '/guides/')
      .replaceAll('](/new)', '](' + base + '/new)')
      .replace(/(["'\x60]|, )\/(?=(?:api|assets|img|icons|logo|favicon|manifest|twitter|new|game|box|graveyard|guides|saves|credit|privacy-policy)\b)/g, '$1' + base + '/')
      .replace(/(href=|window.location = |pathname !== )(["'])\/\2/g, '$1$2' + base + '/$2')
      .replace(/href=\/(?=\s)/g, 'href="' + base + '/"')
      .replaceAll('url.origin}/drop/', 'url.origin}' + base + '/drop/')
      .replace("pathname.replace('/', '')", "pathname.replace('" + base + "/', '')")
    if (next !== text) write(name, next)
  }
}

try {
  prepare()
  execFileSync(process.execPath, [path.resolve('node_modules/vite/bin/vite.js'), 'build'],
    { cwd: work, stdio: 'inherit' })
} finally {
  fs.rmSync(work, { recursive: true, force: true })
}
