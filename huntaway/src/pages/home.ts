import type { PluginProfile } from "@huntaway/plugin"
import type { Doc } from "../repo.ts"
import type { LabelNode, LabelTree } from "../rules.ts"
import type { Publisher } from "../docs.ts"
import type { SiteStatus } from "../hosted.ts"
import { siteName } from "../hosted.ts"
import { at, html, raw, time } from "./html.ts"
import type { Raw } from "./html.ts"
import { docPath } from "../rules.ts"

// A profile's documents: a tree of folders (each document once, however many pages it has), or of labels (a document
// under each of its labels, and an Unlabelled group), with the profile's connection to a hosted docs site above.
// DOC-29: and the documents of the profile of the same name on the board's other hosts, which the page script asks
// them for (`doc.list`) and has this host render in (`home.render`): each marked with its host's name, and linked to
// its own host's profile (the board opens such a path on the host that has the profile).

export interface HomeData {
  readonly profile: PluginProfile
  readonly profiles: ReadonlyArray<PluginProfile>
  readonly view: "folders" | "labels"
  /** In the labels view: only the documents with this label or one under it. */
  readonly label: string | null
  /** This host's documents, then other hosts' (with `host`, its name; their `profile_id` is that host's profile). */
  readonly docs: ReadonlyArray<HomeDoc>
  readonly labels: LabelTree
  readonly site: SiteStatus
  /** The other hosts whose documents couldn't be listed. */
  readonly failed?: ReadonlyArray<string>
}

export type HomeDoc = Pick<Doc, "profile_id" | "slug" | "title" | "folder" | "labels" | "page_count" | "latest_version" | "updated_at"> & {
  readonly task: Publisher | null
  readonly host?: string
}

const labelHref = (profile: string, label: string) => at(`${encodeURIComponent(profile)}/labels/${label.split("/").map(encodeURIComponent).join("/")}`)

/** A document in a tree: a row of the site's ledger (title, pages, version, updated). */
const docRow = (profile: string, d: HomeDoc, depth: number) => html`<li class="tree-doc">
  <span class="tree-title" style="--depth: ${depth}"><a href="${at(docPath(d.profile_id, d.slug, null))}">${d.title}</a>
    ${d.host === undefined ? "" : html`<span class="host-chip" title="On ${d.host}">${d.host}</span>`}
    ${d.task === null ? "" : html`<a class="task" href="/t/${encodeURIComponent(d.task.id)}" title="${d.task.title}">${d.task.key}</a>`}
    ${d.labels.length === 0 ? "" : html`<span class="labels">${d.labels.map((l) => html`<a class="label-chip" href="${labelHref(profile, l)}">${l}</a>`)}</span>`}</span>
  <span class="tree-pages">${d.page_count === 1 ? "1 page" : `${d.page_count} pages`}</span>
  <span class="tree-version">v${d.latest_version}</span>
  <span class="tree-updated">${time(d.updated_at)}</span>
</li>`

interface Folder {
  readonly name: string
  readonly path: string
  readonly folders: Map<string, Folder>
  readonly docs: Array<HomeData["docs"][number]>
}

const folderTree = (docs: HomeData["docs"]): Folder => {
  const root: Folder = { name: "", path: "", folders: new Map(), docs: [] }
  for (const d of docs) {
    let f = root
    for (const seg of d.folder === "" ? [] : d.folder.split("/")) {
      let next = f.folders.get(seg)
      if (next === undefined) {
        next = { name: seg, path: f.path === "" ? seg : `${f.path}/${seg}`, folders: new Map(), docs: [] }
        f.folders.set(seg, next)
      }
      f = next
    }
    f.docs.push(d)
  }
  return root
}

const byName = (a: Folder, b: Folder) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true })
const count = (f: Folder, own = false): number =>
  f.docs.filter((d) => !own || d.host === undefined).length + [...f.folders.values()].reduce((n, c) => n + count(c, own), 0)

/** Folders first, then documents, as the site's home page has them; a folder can be renamed (or moved): its documents on this host. */
const folderList = (profile: string, f: Folder, depth: number): Raw => html`<ul class="tree">
  ${[...f.folders.values()].toSorted(byName).map(
    (c) => html`<li class="tree-folder">
      ${count(c, true) === 0 ? "" : html`<details class="tree-edit"><summary>Rename</summary>
        <form data-call="folder.rename" data-payload='${raw(attrJson({ profile, from: c.path }))}'>
          <label>Rename or move <strong>${c.path}</strong> to</label>
          <input name="to" value="${c.path}" placeholder="Top level" aria-label="New path for ${c.path}">
          <p class="muted small">Moves the ${count(c, true)} ${count(c, true) === 1 ? "document" : "documents"} in it${count(c) === count(c, true) ? "" : " on this host"}, and any subfolders. Leave it empty to move them to the top level.</p>
          <p class="error"></p><button class="primary">Rename</button>
        </form></details>`}
      <details class="folder" open><summary style="--depth: ${depth}"><span class="folder-name">${c.name}</span> <span class="muted small">${count(c)}</span></summary>
      ${folderList(profile, c, depth + 1)}</details></li>`,
  )}
  ${f.docs.toSorted(byTitle).map((d) => docRow(profile, d, depth))}
</ul>`

const byTitle = (a: { readonly title: string }, b: { readonly title: string }) => a.title.localeCompare(b.title, undefined, { sensitivity: "base", numeric: true })

/** JSON for a single-quoted attribute. */
export const attrJson = (v: unknown) => JSON.stringify(v).replaceAll("&", "&amp;").replaceAll("'", "&#39;").replaceAll("<", "&lt;")

const labelList = (profile: string, nodes: ReadonlyArray<LabelNode>, docs: HomeData["docs"], depth: number): Raw => html`<ul class="tree">
  ${nodes.map((n) => {
    const own = docs.filter((d) => d.labels.some((l) => l.toLowerCase() === n.path.toLowerCase())).toSorted(byTitle)
    return html`<li class="tree-folder"><details class="folder" open><summary style="--depth: ${depth}"><span class="folder-name">${n.name}</span>
      <span class="muted small">${n.documents}</span> <a class="label-filter" href="${labelHref(profile, n.path)}" title="Only documents labelled ${n.path}">Filter</a></summary>
      ${labelList(profile, n.children, docs, depth + 1)}
      ${own.length === 0 ? "" : html`<ul class="tree">${own.map((d) => docRow(profile, d, depth + 1))}</ul>`}</details></li>`
  })}
</ul>`

/** The labels under `path` (case aside), as the tree has them. */
const subtree = (nodes: ReadonlyArray<LabelNode>, path: string): ReadonlyArray<LabelNode> => {
  for (const n of nodes) {
    if (n.path.toLowerCase() === path.toLowerCase()) return [n]
    const inner = subtree(n.children, path)
    if (inner.length > 0) return inner
  }
  return []
}

/** The profile's connection to a hosted docs site: signing in (the code to check), or how it's connected, or how to connect. */
export const sitePanel = (profile: string, s: SiteStatus): Raw => {
  const name = siteName(s.site_url)
  if (s.connected) {
    return html`<p class="site-line muted small">Publishing to <a href="${s.site_url}">${name}</a>${s.login === null ? "" : html` as <b>${s.login}</b>`}
      (${s.kind === "token" ? "access token" : "signed in"} ${time(s.connected_at)})
      <form class="inline" data-call="site.disconnect" data-payload='${raw(attrJson({ profile }))}'><button class="link">Disconnect</button><span class="error"></span></form></p>`
  }
  const p = s.pending
  if (p !== null) {
    return html`<div class="panel">
      ${
        p.error === null
          ? html`<p>Open <a href="${p.verification_uri_complete ?? p.verification_uri}">${p.verification_uri_complete ?? p.verification_uri}</a>,
            sign in to ${siteName(p.site_url)}, check that it shows this code, and choose <b>Allow</b>:</p>
            <p class="code">${p.user_code}</p><p class="muted small">The code expires at ${time(p.expires_at)}. This page changes once you've allowed it.</p>`
          : html`<p class="error">${p.error}</p>`
      }
      <form class="inline" data-call="site.cancel" data-payload='${raw(attrJson({ profile }))}'><button>${p.error === null ? "Cancel" : "Close"}</button><p class="error"></p></form>
    </div>`
  }
  return html`<details class="connect"><summary>Connect to a hosted docs site</summary>
    <p class="muted small">To publish documents there, to share them and collect comments.</p>
    <form data-call="site.start" data-payload='${raw(attrJson({ profile }))}'>
      <div class="row"><label for="site-url">Site</label><input id="site-url" name="site" value="${s.site_url}"> <button class="primary">Sign in</button></div><p class="error"></p>
    </form>
    <form data-call="site.token" data-payload='${raw(attrJson({ profile }))}'>
      <p class="muted small">Or paste a personal access token from the site's <b>Access</b> page:</p>
      <div class="row"><input name="site" type="hidden" value="${s.site_url}"><input name="token" type="password" aria-label="Access token" autocomplete="off"> <button>Connect</button></div><p class="error"></p>
    </form></details>`
}

export const homePage = (d: HomeData): Raw => {
  const p = encodeURIComponent(d.profile.id)
  const label = d.label?.toLowerCase() ?? null
  const shown = label === null ? d.docs : d.docs.filter((x) => x.labels.some((l) => l.toLowerCase() === label || l.toLowerCase().startsWith(`${label}/`)))
  const unlabelled = d.docs.filter((x) => x.labels.length === 0).toSorted(byTitle)
  const pending = d.site.pending !== null && !d.site.connected
  return html`<main class="page">
  <div class="home-head"><h1>Documents</h1><a class="button primary" href="${at(`${p}/new`)}">New document</a></div>
  <div class="home-bar">
    ${d.profiles.length > 1 ? html`<nav class="view-toggle" aria-label="Profile">${d.profiles.map((x) => html`<a href="${at(encodeURIComponent(x.id))}"${x.id === d.profile.id ? raw(' aria-current="true"') : ""}>${x.name}</a>`)}</nav>` : ""}
    ${d.docs.length === 0 ? "" : html`<nav class="view-toggle" aria-label="Show documents by"><a href="${at(p)}"${d.view === "folders" ? raw(' aria-current="true"') : ""}>Folders</a><a href="${at(`${p}/labels`)}"${d.view === "labels" ? raw(' aria-current="true"') : ""}>Labels</a></nav>`}
  </div>
  ${pending ? sitePanel(d.profile.id, d.site) : ""}
  ${
    d.view === "labels" && d.label !== null
      ? html`<p class="label-filter-bar">Documents labelled <a class="label-chip" href="${labelHref(d.profile.id, d.label)}">${d.label}</a> or a label under it. <a href="${at(`${p}/labels`)}">Show all labels</a></p>`
      : ""
  }
  ${
    d.docs.length === 0
      ? html`<div class="card"><p><strong>Nothing here yet.</strong></p><p>Agents publish documents with the <code>docs</code> MCP server's <code>publish_document</code>, or write one with <b>New document</b>.</p></div>`
      : html`<div class="doc-tree"><div class="tree-head"><span>Title</span><span>Pages</span><span>Version</span><span>Updated</span></div>${
          d.view === "folders"
            ? folderList(d.profile.id, folderTree(d.docs), 0)
            : d.label !== null
              ? labelList(d.profile.id, subtree(d.labels.labels, d.label), shown, 0)
              : html`${labelList(d.profile.id, d.labels.labels, d.docs, 0)}
                ${unlabelled.length === 0 ? "" : html`<ul class="tree"><li class="tree-folder"><details class="folder" open><summary style="--depth: 0"><span class="folder-name muted">Unlabelled</span> <span class="muted small">${unlabelled.length}</span></summary>
                  <ul class="tree">${unlabelled.map((x) => docRow(d.profile.id, x, 1))}</ul></details></li></ul>`}`
        }</div>`
  }
  ${d.failed === undefined || d.failed.length === 0 ? "" : html`<p class="muted small">Couldn't list the documents on ${d.failed.join(", ")}.</p>`}
  ${pending ? "" : sitePanel(d.profile.id, d.site)}
</main>`
}
