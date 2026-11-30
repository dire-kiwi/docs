# @dire-kiwi/docs-huntaway

The docs plugin for [Huntaway](https://github.com/dire-kiwi/huntaway): documents that agents on the board publish
(reports, plans, research) and people read, answer, comment on and publish on to a hosted docs site. It is Huntaway's plugin
API (`@huntaway/plugin`, Huntaway's docs/plan/15-plugins.md) over this repository's renderer, so the board's documents
are the docs project's own and don't drift from the hosted site.

It replaces the documents Huntaway had built in. Its id is `docs`, so:

- **Agents** get an MCP server named `docs` (`mcp__docs__<tool>`) with the hosted server's tools, schemas, checks,
  errors and warnings: `publish_document`, `create_upload_url`, `list_documents`, `get_document`, `read_page`, `move_document`,
  `set_document_labels`, `list_labels`, `get_feedback` and `list_components` (not `share_document`). They run without a
  permission prompt, as they only touch the plugin's own data.
- **People** read documents at `/docs/<profile id>/d/<slug>/` on the board, the paths the built-in documents had, so
  links agents handed out keep working. The menu has a **Docs** entry; a task's page lists the documents it published;
  Settings has a Docs section.

## What it does

- **The hosted site's look** (DOC-28): the pages use the site's stylesheet (`frontend/src/styles.css`, with the
  reader's and the editors'), its fonts (Fraunces and Atkinson Hyperlegible, from jsDelivr, which the board's frame
  policy allows) and its markup: the folders as a ledger on a sheet, and a document's page menu (title, versions,
  labels to add and remove, its pages with the headings of the one shown, and what can be done with it) beside the
  page as a sheet on the desk, with comments as notes beside it. They are light or dark as the board is (its colour
  scheme on the frame wins over the site's, which follows the system). On a narrow frame the menu is behind a
  **☰ Pages** button.
- **Documents with versions, folders and labels**, as on the hosted site: every publish is a new version, `mode:
  "merge"` keeps the other pages, a new document goes in a folder named after its task's project, and labels nest with
  `/`. The home page shows a profile's documents by folder (rename a folder there) or by label.
- **Every host's documents** (DOC-29): on a board that links several hosts (Huntaway's HE-139 bridge, `huntaway.hosts()`),
  the home page also lists the documents of the profile of the same name on each other host, in the same folders and
  labels, each with its host's name. The page script asks each host for them (the `doc.list` call there) and has its own
  host render the page with them in (`home.render`), again when the hosts change or one says its documents have.
  Those rows open on their own host (`/docs/<that host's profile id>/d/<slug>/`); a folder's Rename moves this host's
  documents only; a host that doesn't answer is named in a line under the list. A board without the bridge shows this
  host's documents, as before.
- **Images**: given in `images` or inline as `data:` URIs, checked by the renderer, converted to AVIF with
  [sharp](https://sharp.pixelplumbing.com/) (at most 500 KB each after conversion), and kept once per profile. An
  image file needn't go through a tool call as base64: `create_upload_url` gives a URL on the board
  (`/plugins/docs/uploads/<token>`, the plugin's one HTTP route, good for an hour), the agent sends files to it with
  `curl`, and `images` names each by the id its upload answered (`{ name, upload }`), a random UUID kept for a day.
  Pages show images as `data:` URLs, since the board's frame reaches no network but a few CDNs.
- **Comments** on the text, as the hosted reader has them (DOC-14): select text, write in the popup, and it saves when
  you click away; comments show as bubbles beside their quotes. **Send** puts the unsent ones in one message to the
  task that published the newest version, and agents read them with `get_feedback`.
- **Editing** (DOC-18): **Edit** on a document opens the hosted site's editor (`frontend/src/editor.ts`): every page's
  source beside a live preview, a Markdown toolbar, pages to add, rename, reorder and delete, and images to upload.
  **Save** publishes all the pages as a new version (with no task), and **New document** on the home page writes one.
  Unsaved changes are kept in the plugin's database as a draft (the board reloads its pages whenever a document
  changes), and come back when the editor opens again.
- **Mockups and the design editor**: a page published as HTML (`"format": "html"`) is a mockup, and its page is the
  hosted site's design editor (`frontend/src/design/`): every mockup of the document as a frame on a canvas, where the
  user inspects and changes elements, tunes the mockup's CSS custom properties, edits its HTML, comments on elements
  and saves the changed mockups as a new version. Comments on elements go to the task with the others, and
  `get_feedback` gives each one's selector (`element`). The board's frame for a plugin's page has no origin, so each
  mockup is in a frame of its own that runs the editor's agent (bundled into the page script) and nothing the mockup
  brings: a policy with a one-time nonce allows that script only. Unsaved changes are kept as a draft beside the
  document editor's. A mockup's page with `?details` is the document's own page (labels, versions, publishing, delete).
- **Publishing to a hosted docs site**: connect a profile from the home page (the OAuth device sign-in, or a pasted
  personal access token), then **Publish** a version from its page. Publishing again adds a version to the same
  document there. Tokens stay in the plugin's database on the host and are renewed there.
- **Answers to form fields** (`<Approval />`, `TextInput`, `Select` and the rest), saved as the user gives them (text
  after a pause, choices straight away), per version and page, and shown again in the fields. **Send** puts the unsent
  ones in the same message as the comments, with each field's label, and agents read them with `get_feedback`
  (`responses`). Changing a sent answer makes it unsent again.

On its first run on a host, the plugin copies the board's built-in documents (the `docs*`/`doc_*` tables, with
images, comments and hosted-site connections) into its own database (migration `0002-copy-the-board-s-documents`).

## Install it in Huntaway

Each release attaches the package to a GitHub release:

```sh
cd apps/server
pnpm add https://github.com/dire-kiwi/docs/releases/download/huntaway-v0.6.0/dire-kiwi-docs-huntaway-0.6.0.tgz
```

then list it in `apps/server/src/plugins/installed.ts`:

```ts
import docs from "@dire-kiwi/docs-huntaway"

export const installed: ReadonlyArray<Plugin> = [docs]
```

The board has to give up its own `docs` first: take `docs` off `RESERVED_IDS`, and remove the built-in documents (the
`docs` MCP server, the Docs page and its route, the `docs.*` RPCs). `@huntaway/plugin` and `effect` are peer
dependencies: the plugin runs on the board's.

## Develop

Requirements: Node.js 24+, pnpm, and the renderer built from this repository (the plugin links it while you work on it,
see `pnpm-workspace.yaml`):

```sh
crates/docs-render-wasm/build.sh   # from the repository root
cd huntaway
pnpm install
pnpm typecheck
pnpm test        # the tools, pages and calls over an in-memory database, and a pretend docs site
pnpm preview     # the pages at http://localhost:4100/docs/, in a sandboxed frame as the board shows them
pnpm build       # dist/: the server code as JavaScript, the page script (client/page.ts) and the site's styles bundled
```

`pnpm preview` runs the plugin on `.preview/plugin.db` (or in `PREVIEW_DIR`) with a pretend board (one profile, project
and task), under the board's policy for a plugin's frame. The first time, it publishes a sample document and a
document of mockups (`/docs/preview/d/mockups/screens/home` is the design editor). It prints what it would send to the
task. `/docs/?slot=task` shows the task's panel, and `/docs/?slot=settings` the Settings section.

Layout:

- `src/index.ts`: the plugin (`definePlugin`) and its parts
- `src/schema.ts`: its tables, and copying the board's
- `src/tools.ts`: the MCP server; `src/docs.ts`: documents, comments and what the tools answer; `src/publish.ts`:
  `publish_document`; `src/images.ts`: AVIF conversion; `src/uploads.ts`: the route image files are uploaded to
- `src/hosted.ts`, `src/siteRepo.ts`: connecting to and publishing on a hosted docs site
- `src/pages/`: the pages (HTML, rendered on the host, in the site's markup; `styles.ts` has what only they have,
  `fonts.ts` the site's fonts) and `src/calls.ts`, what they call
- `client/page.ts`: the pages' script (forms, answers, comments, Mermaid diagrams, the editor, the design editor), sharing
  `frontend/src/answer.ts`, `quote.ts`, `bubbles.ts`, `diagrams.ts`, `editor.ts`, `nav.ts`, `time.ts` and `design/` with
  the site; `scripts/build.mjs` bundles `frontend/src/design/agent.ts` into it as source, for the mockups' frames, and
  `frontend/src/styles.css` into `dist/site.css`
- `vendor/huntaway-plugin/`: a copy of Huntaway's plugin API, to type-check and test against until Huntaway publishes it

## Release

The plugin depends on the renderer's release, so release the renderer first (a `render-v<version>` tag, see
[its README](../crates/docs-render-wasm/README.md)) and point `dependencies` at it. Then bump `version` in `package.json`, merge, and push a tag `huntaway-v<version>` on `main`: CI builds, tests and attaches the
tarball to a GitHub release.
