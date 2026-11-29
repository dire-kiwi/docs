import type { NavNode } from "@dire-kiwi/docs-render"
import type { Comment, Doc, VersionRow } from "../repo.ts"
import type { Publisher, RenderedPage } from "../docs.ts"
import type { SiteStatus } from "../hosted.ts"
import { siteName } from "../hosted.ts"
import type { Published } from "../siteRepo.ts"
import { docPath } from "../rules.ts"
import { at, html, raw, time } from "./html.ts"
import type { Raw } from "./html.ts"
import { attrJson } from "./home.ts"

// A document's page, laid out as the hosted site's (DOC-28): the page menu (its title, its versions, its labels to add
// and remove, the pages with the headings of the one shown, and what can be done with it: move, publish to the hosted
// site, delete), the page rendered as a sheet, and its comments beside the text (the hosted site's reader, DOC-14:
// select text and comment in the popup, saved when you click away; the comments as notes beside their quotes).
// Comments are on the version shown. A mockup's page is the design editor instead (see index.ts): this is what its
// "Document details" shows, with a link to the editor in place of the page.

export interface DocData {
  readonly doc: Doc
  readonly number: number | null
  readonly version: VersionRow
  readonly versions: ReadonlyArray<VersionRow & { readonly task: Publisher | null }>
  readonly nav: ReadonlyArray<NavNode>
  readonly page: RenderedPage
  readonly comments: ReadonlyArray<Comment>
  readonly commentsTask: Publisher | null
  readonly published: Published | null
  readonly site: SiteStatus
  readonly urlSuffix: (path: string) => string
}

/** The pages as a tree; the page being read has its headings under it (the site's page menu). */
const navList = (d: DocData, nodes: ReadonlyArray<NavNode>): Raw => html`<ul>
  ${nodes.map(
    (n) => html`<li>${
      n.page === null
        ? html`<span class="folder">${n.title}</span>`
        : html`<a href="${at(docPath(d.doc.profile_id, d.doc.slug, d.number) + d.urlSuffix(n.page))}"${n.page === d.page.path ? raw(' aria-current="page"') : ""}>${n.title}</a>${
            n.page === d.page.path && d.page.toc.length > 0
              ? html`<ul class="toc" aria-label="On this page">${d.page.toc.map((t) => html`<li class="toc-${t.depth}"><a href="#${t.id}">${t.text}</a></li>`)}</ul>`
              : ""
          }`
    }${n.children.length > 0 ? navList(d, n.children) : ""}</li>`,
  )}
</ul>`

const bubble = (c: Comment) => html`<div class="comment-bubble${c.comment === "" ? " quote-only" : ""}" data-id="${c.id}" data-quote="${c.quote}" data-prefix="${c.prefix}" data-suffix="${c.suffix}">
  <blockquote>${c.quote}</blockquote><p>${c.comment}</p>
  <footer>${c.sent_at === null ? "" : html`<span class="sent" title="Sent ${c.sent_at}">sent</span> · `}${time(c.created_at)}<span class="grow"></span>
    <button type="button" class="link edit-comment">Edit</button><button type="button" class="link delete-comment">Delete</button></footer>
</div>`

export const docPage = (d: DocData): Raw => {
  const { doc } = d
  const profile = doc.profile_id
  const home = at(encodeURIComponent(profile))
  const latest = doc.latest_version
  const shownLatest = d.version.number === latest
  const here = { profile, slug: doc.slug }
  const site = siteName(d.site.site_url)
  const pageUrl = (n: number | null) => at(docPath(profile, doc.slug, n) + d.urlSuffix(d.page.path))
  const by = d.version.task_id === null ? null : (d.versions.find((v) => v.number === d.version.number)?.task ?? null)
  return html`<div class="doc-layout">
  <button type="button" class="nav-toggle" aria-controls="doc-nav" aria-expanded="false">☰ Pages</button>
  <nav class="doc-nav" id="doc-nav" aria-label="Pages">
    <a class="doc-title" href="${at(docPath(profile, doc.slug, null))}">${doc.title}</a>
    <details class="version-pick"><summary class="version-link" title="Its versions">Version ${d.version.number}${shownLatest ? " (latest)" : ""} ▾</summary><ol>
      ${d.versions.map(
        (v) => html`<li><a href="${pageUrl(v.number === latest ? null : v.number)}"${v.number === d.version.number ? raw(' aria-current="page"') : ""}>v${v.number}${v.message === null ? "" : ` · ${v.message}`}
          <span class="muted small">${time(v.created_at)}${v.task === null ? "" : ` · ${v.task.key}`}</span></a></li>`,
      )}</ol></details>
    <div class="doc-labels">
      ${doc.labels.map(
        (l) => html`<span class="label-chip"><a href="${at(`${encodeURIComponent(profile)}/labels/${l.split("/").map(encodeURIComponent).join("/")}`)}">${l}</a><form class="inline" data-call="doc.labels" data-payload='${raw(attrJson({ ...here, labels: doc.labels.filter((x) => x !== l).join(",") }))}'><button class="link label-remove" aria-label="Remove label ${l}" title="Remove">×</button></form></span>`,
      )}
      <form class="label-add" data-call="doc.labels" data-payload='${raw(attrJson({ ...here, labels: doc.labels.join(",") }))}'>
        <input type="text" name="add" required placeholder="Add a label" aria-label="Add a label"><button>Add</button>
      </form>
    </div>
    ${navList(d, d.nav)}
    <div class="doc-links">
      <a href="${home}">All documents</a>
      <button type="button" class="link" data-toggle="move-form">Move${doc.folder === "" ? "" : html` <span class="muted small">(in ${doc.folder})</span>`}</button>
      ${d.site.connected ? html`<button type="button" class="link" data-toggle="publish-form">Publish to ${site}</button>` : ""}
      ${d.published === null ? "" : html`<a href="${d.published.url}">On ${siteName(d.published.site_url)} <span class="muted small">(v${d.published.remote_version}, from v${d.published.local_version})</span></a>`}
      <button type="button" class="link danger" data-toggle="delete-form">Delete</button>
    </div>
    <p class="doc-published muted small">Published ${by === null ? "" : html`by <a href="/t/${encodeURIComponent(by.id)}">${by.key}</a> `}${time(d.version.created_at)}${d.version.message === null ? "" : html`<br>“${d.version.message}”`}</p>
  </nav>
  <main class="doc-main">
    ${
      shownLatest
        ? html`<div class="doc-actions"><a class="button" href="${at(`${docPath(profile, doc.slug, null)}-/edit/${d.urlSuffix(d.page.path)}`)}" title="Edit the document's pages and save them as a new version">✎ Edit</a></div>`
        : ""
    }
    <form class="panel" id="move-form" data-call="doc.move" data-payload='${raw(attrJson(here))}' hidden>
      <div class="row"><input name="folder" value="${doc.folder}" placeholder="Top level" aria-label="Folder"> <button class="primary">Move</button></div>
      <p class="muted small">A folder like docs/plans, or nothing for the top level. Its URL stays the same.</p><p class="error"></p>
    </form>
    ${
      d.site.connected
        ? html`<form class="panel" id="publish-form" data-call="site.publish" data-payload='${raw(attrJson({ ...here, version: d.version.number }))}' hidden>
            <p>Publish version ${d.version.number}, with all its pages, to <a href="${d.site.site_url}">${site}</a>${d.site.login === null ? "" : ` as ${d.site.login}`}.</p>
            <div class="row"><label>Slug there <input name="remote_slug" value="${d.published?.remote_slug ?? doc.slug}"></label>
              <button class="primary">Publish</button></div>
            <p class="publish-result small"></p><p class="error"></p>
          </form>`
        : ""
    }
    <form class="panel" id="delete-form" data-call="doc.delete" data-payload='${raw(attrJson(here))}' data-then="${home}" hidden>
      <div class="row"><span>Delete “${doc.title}” with all its versions and comments?</span> <button class="danger">Delete it</button></div><p class="error"></p>
    </form>
    ${shownLatest ? "" : html`<div class="banner">You are viewing version ${d.version.number}. <a href="${pageUrl(null)}">Go to the latest version (v${latest})</a></div>`}
    <div class="send-bar" id="send-bar"></div>
    <div class="doc-body">
      <div class="doc-text docs-render">${d.page.warnings.map((w) => html`<div class="render-warning">⚠ ${w}</div>`)}${
        d.page.format === "html"
          ? html`<div class="banner">${d.page.title} is a mockup. <a href="${pageUrl(d.number)}">Open it in the design editor</a></div>`
          : d.page.html === null
            ? html`<div class="render-error">This page can't be shown: ${d.page.error ?? "it doesn't render"}.</div>`
            : html`<article class="doc-content" data-version="${d.version.number}" data-page="${d.page.path}">${d.page.has_h1 ? "" : html`<h1>${d.page.title}</h1>`}${raw(d.page.html)}</article>`
      }</div>
      <aside class="comment-rail" id="comments" aria-label="Comments">${d.page.format === "html" ? "" : d.comments.filter((c) => c.version === d.version.number && c.page === d.page.path).map(bubble)}</aside>
    </div>
  </main>
</div>`
}
