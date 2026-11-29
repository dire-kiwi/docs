// Builds the plugin into dist/: the page script bundled for the frame (dist/client.js, read when the plugin starts), the
// site's stylesheet (dist/site.css, likewise), and, without --client, the server code compiled to JavaScript with its types (the board runs it from node_modules,
// where Node doesn't strip types).
import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const clientOnly = process.argv.includes("--client")

if (!clientOnly) rmSync(join(root, "dist"), { recursive: true, force: true })
// The design editor's side of a mockup's frame (frontend/src/design/agent.ts), as source: the page script puts it in
// each frame it makes (a frame in the board's sandboxed frame is out of the page's reach, so it runs its own script).
const agent = await build({
  entryPoints: [join(root, "../frontend/src/design/agent.ts")],
  bundle: true,
  format: "iife",
  target: "es2022",
  minify: true,
  legalComments: "none",
  write: false,
  logLevel: "warning",
})
await build({
  entryPoints: [join(root, "client/page.ts")],
  outfile: join(root, "dist/client.js"),
  bundle: true,
  format: "iife",
  target: "es2022",
  minify: true,
  legalComments: "none",
  define: { DESIGN_AGENT: JSON.stringify(agent.outputFiles[0].text) },
  logLevel: "warning",
})
// The site's stylesheet (frontend/src/styles.css, with the reader's and the editors'), so the pages look as the site's
// do. In a layer, so the board's own rules on the frame's :root (its colour scheme) win over the site's.
const css = await build({
  entryPoints: [join(root, "../frontend/src/styles.css")],
  bundle: true,
  minify: true,
  write: false,
  logLevel: "warning",
})
mkdirSync(join(root, "dist"), { recursive: true })
writeFileSync(join(root, "dist/site.css"), `@layer site{${css.outputFiles[0].text}}`)
if (!clientOnly) execFileSync(join(root, "node_modules/.bin/tsc"), ["-p", join(root, "tsconfig.build.json")], { stdio: "inherit" })
