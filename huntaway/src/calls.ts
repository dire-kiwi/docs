import { Effect, Schema } from "effect"
import { pluginCall } from "@huntaway/plugin"
import type { PluginCall, PluginError } from "@huntaway/plugin"
import type { Docs } from "./docs.ts"
import { Comment } from "./repo.ts"
import type { Hosted } from "./hosted.ts"
import type { HomeDoc } from "./pages/home.ts"
import type { Raw } from "./pages/html.ts"

// What the plugin's pages call (`huntaway.call(method, payload)` in their frames, over the board's `plugins.call`):
// changing documents (and editing them: previews, drafts and saving a version), comments and answers, and the profile's connection to a hosted docs site.
// DOC-29: and listing a profile's documents for the home page on another host (`doc.list`), and rendering this host's
// home with those (`home.render`). All but those, `doc.preview` and `site.status` need `operate`.

const Where = { profile: Schema.String, slug: Schema.String }
const Ok = Schema.Struct({ ok: Schema.Boolean })
const ok = { ok: true }
const Anything = Schema.Unknown

/** A document as a home page lists it (`HomeDoc`). */
const Listed = Schema.Struct({
  profile_id: Schema.String,
  slug: Schema.String,
  title: Schema.String,
  folder: Schema.String,
  labels: Schema.Array(Schema.String),
  page_count: Schema.Int,
  latest_version: Schema.Int,
  updated_at: Schema.String,
  task: Schema.NullOr(Schema.Struct({ id: Schema.String, key: Schema.String, title: Schema.String })),
})

/** What the calls need of the pages (src/pages/index.ts). */
export interface Home {
  readonly listed: (profile: string) => Effect.Effect<ReadonlyArray<HomeDoc>, PluginError>
  readonly homeMain: (
    profile: string,
    view: "folders" | "labels",
    label: string | null,
    others: ReadonlyArray<HomeDoc>,
    failed: ReadonlyArray<string>,
  ) => Effect.Effect<{ readonly main: Raw }, PluginError>
}

/** Labels as the page's field gives them: comma-separated. */
const labelsOf = (raw: string) =>
  raw
    .split(",")
    .map((l) => l.trim())
    .filter((l) => l !== "")

export const makeCalls = (docs: Docs, hosted: Hosted, home: Home): Readonly<Record<string, PluginCall>> => ({
  "doc.list": pluginCall({
    scope: "read",
    payload: Schema.Struct({ profile: Schema.String }),
    success: Schema.Struct({ docs: Schema.Array(Listed) }),
    handle: ({ profile }) => Effect.map(home.listed(profile), (docs) => ({ docs })),
  }),
  "home.render": pluginCall({
    scope: "read",
    payload: Schema.Struct({
      profile: Schema.String,
      view: Schema.Literals(["folders", "labels"]),
      label: Schema.NullOr(Schema.String),
      // Each other host's documents (its `doc.list`), under its name; and the hosts that didn't answer.
      others: Schema.Array(Schema.Struct({ host: Schema.String, docs: Schema.Array(Listed) })),
      failed: Schema.Array(Schema.String),
    }),
    success: Schema.Struct({ html: Schema.String }),
    handle: ({ profile, view, label, others, failed }) =>
      Effect.map(
        home.homeMain(
          profile,
          view,
          label,
          others.flatMap((o) => o.docs.map((d) => ({ ...d, host: o.host }))),
          failed,
        ),
        ({ main }) => ({ html: main.html }),
      ),
  }),
  "doc.labels": pluginCall({
    scope: "operate",
    // The labels, comma-separated; with `add`, those and one more (the page menu's "Add a label").
    payload: Schema.Struct({ ...Where, labels: Schema.String, add: Schema.optional(Schema.String) }),
    success: Ok,
    handle: ({ profile, slug, labels, add }) => Effect.as(docs.update(profile, slug, { labels: labelsOf(add === undefined ? labels : `${labels},${add}`) }), ok),
  }),
  "doc.move": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ ...Where, folder: Schema.String }),
    success: Ok,
    handle: ({ profile, slug, folder }) => Effect.as(docs.update(profile, slug, { folder }), ok),
  }),
  "doc.delete": pluginCall({
    scope: "operate",
    payload: Schema.Struct(Where),
    success: Ok,
    handle: ({ profile, slug }) => Effect.as(docs.delete(profile, slug), ok),
  }),
  "folder.rename": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ profile: Schema.String, from: Schema.String, to: Schema.String }),
    success: Schema.Struct({ moved: Schema.Array(Schema.String) }),
    handle: ({ profile, from, to }) => docs.renameFolder(profile, from, to),
  }),
  "doc.preview": pluginCall({
    scope: "read",
    payload: Schema.Struct({ profile: Schema.String, slug: Schema.NullOr(Schema.String), path: Schema.String, format: Schema.String, content: Schema.String }),
    success: Anything,
    handle: ({ profile, slug, ...page }) => docs.preview(profile, slug, page),
  }),
  "doc.save": pluginCall({
    scope: "operate",
    payload: Schema.Struct({
      profile: Schema.String,
      slug: Schema.NullOr(Schema.String),
      base_version: Schema.NullOr(Schema.Int),
      title: Schema.String,
      folder: Schema.NullOr(Schema.String),
      message: Schema.NullOr(Schema.String),
      pages: Schema.Array(Schema.Unknown),
      images: Schema.Array(Schema.Unknown),
      // From the design editor: only the mockups it changed (the other pages are kept).
      design: Schema.optionalKey(Schema.Boolean),
    }),
    success: Anything,
    handle: ({ profile, ...input }) => docs.save(profile, input),
  }),
  "draft.keep": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ profile: Schema.String, slug: Schema.NullOr(Schema.String), draft: Schema.Unknown, design: Schema.optionalKey(Schema.Boolean) }),
    success: Ok,
    handle: ({ profile, slug, draft, design }) => Effect.as(docs.keepDraft(profile, slug, draft ?? null, design === true), ok),
  }),
  "comment.add": pluginCall({
    scope: "operate",
    payload: Schema.Struct({
      ...Where,
      version: Schema.Int,
      page: Schema.String,
      quote: Schema.String,
      prefix: Schema.String,
      suffix: Schema.String,
      // On a mockup: a CSS selector for the element the comment is on.
      anchor: Schema.optionalKey(Schema.String),
      comment: Schema.String,
    }),
    success: Comment,
    handle: ({ profile, slug, ...c }) => docs.addComment(profile, slug, c),
  }),
  "comment.update": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ ...Where, id: Schema.Int, comment: Schema.String }),
    success: Comment,
    handle: ({ profile, slug, id, comment }) => docs.updateComment(profile, slug, id, comment),
  }),
  "comment.delete": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ ...Where, id: Schema.Int }),
    success: Ok,
    handle: ({ profile, slug, id }) => Effect.as(docs.deleteComment(profile, slug, id), ok),
  }),
  "answer.save": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ ...Where, version: Schema.Int, page: Schema.String, field: Schema.String, value: Schema.Unknown }),
    success: Schema.Struct({ saved_at: Schema.String, unsent_answers: Schema.Int }),
    handle: ({ profile, slug, ...a }) => docs.saveAnswer(profile, slug, a),
  }),
  "feedback.send": pluginCall({
    scope: "operate",
    payload: Schema.Struct(Where),
    success: Schema.Struct({
      comments: Schema.Int,
      answers: Schema.Int,
      task: Schema.Struct({ id: Schema.String, key: Schema.String, title: Schema.String }),
    }),
    handle: ({ profile, slug }) => docs.sendFeedback(profile, slug),
  }),
  "site.status": pluginCall({
    scope: "read",
    payload: Schema.Struct({ profile: Schema.String }),
    success: Anything,
    handle: ({ profile }) => Effect.andThen(docs.profileOf(profile), hosted.status(profile)),
  }),
  "site.start": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ profile: Schema.String, site: Schema.String }),
    success: Anything,
    handle: ({ profile, site }) => Effect.andThen(docs.profileOf(profile), hosted.startDevice(profile, site)),
  }),
  "site.cancel": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ profile: Schema.String }),
    success: Anything,
    handle: ({ profile }) => hosted.cancelDevice(profile),
  }),
  "site.token": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ profile: Schema.String, site: Schema.String, token: Schema.String }),
    success: Anything,
    handle: ({ profile, site, token }) => Effect.andThen(docs.profileOf(profile), hosted.connectToken(profile, site, token)),
  }),
  "site.disconnect": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ profile: Schema.String }),
    success: Anything,
    handle: ({ profile }) => hosted.disconnect(profile),
  }),
  "site.publish": pluginCall({
    scope: "operate",
    payload: Schema.Struct({ ...Where, version: Schema.Int, remote_slug: Schema.String, confirmed: Schema.optionalKey(Schema.Boolean) }),
    success: Anything,
    handle: ({ profile, slug, version, remote_slug, confirmed }) =>
      Effect.flatMap(docs.docOf(profile, slug), (d) => hosted.publish(profile, d, version, { slug: remote_slug, ask: confirmed !== true })),
  }),
})
