// The pages' look is the hosted site's (DOC-28): its stylesheet, frontend/src/styles.css with the reader's and the
// editors' (bundled into dist/site.css, in a layer so the board's colour scheme on the frame's :root wins), and its
// fonts (fonts.ts). The pages use the site's markup (the document's page menu with the headings of the page, the page
// as a sheet on the desk, the folders as a ledger). These are what only the plugin's pages have: no top bar (the board
// has its own header), the forms for what the site does on pages of its own (labels, move, publish, delete), the
// versions as a menu, the bar that sends comments and answers to the task, and the task panel and Settings section,
// which sit in the board's own pages.

export const STYLES = `
:root{--topbar:0px}
.grow{flex:1}
.error{color:var(--danger);margin:6px 0 0}
.error:empty{display:none}
input:not([type]),input[type="password"]{font:inherit;color:inherit;width:100%;padding:7px 10px;border:1.5px solid var(--line);border-radius:3px;background:var(--bg)}
input:not([type]):focus-visible,input[type="password"]:focus-visible{outline:none;box-shadow:3px 3px 0 var(--accent)}

/* A form opened from the page menu or the home page: a sheet of its own. */
.panel{margin:0 0 18px;padding:14px 18px;border:1.5px solid var(--line);border-radius:var(--radius);background:var(--bg);box-shadow:var(--lift)}
.panel>p:first-child{margin-top:0}
.panel .row{flex-wrap:wrap}
.panel .row>input,.panel .row>label{flex:1;min-width:12em}
.panel .row>label{display:flex;gap:8px;align-items:center}
.panel .muted.small{margin:8px 0 0}
.code{font:700 1.6em var(--mono);letter-spacing:.12em;margin:.4em 0}

/* The home page: the profiles, then folders or labels. */
.home-bar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:0 0 18px}
.home-bar .view-toggle{margin:0}
.tree-title .task{font-family:var(--mono);font-size:.72em;margin-left:4px}
/* A document of another host's (DOC-29): its host's name. */
.host-chip{display:inline-block;margin-left:6px;padding:0 7px;border-radius:999px;background:var(--desk);color:var(--fg-muted);border:1px solid var(--line);font-family:var(--mono);font-size:.68rem;line-height:1.65;vertical-align:baseline}
.tree-folder>.tree-edit>form .row{flex-wrap:nowrap}
details.connect>form{margin-top:12px}
.site-line{margin:28px 0 0}
.site-line form.inline{margin-left:8px}

/* A document: the versions as a menu under the title, what can be done with it in the page menu's links. */
.version-pick{position:relative}
.version-pick>summary{list-style:none;cursor:pointer}
.version-pick>summary::-webkit-details-marker{display:none}
.version-pick>ol{position:absolute;z-index:6;left:0;right:6px;top:calc(100% - 10px);max-height:340px;overflow:auto;margin:0;padding:6px 0;
  list-style:none;background:var(--bg);border:1.5px solid var(--line);border-radius:var(--radius);box-shadow:var(--sheet)}
.version-pick li a{display:block;padding:5px 14px;color:var(--fg);text-decoration:none;line-height:1.35}
.version-pick li a:hover{background:var(--bg-soft)}
.version-pick li a[aria-current="page"]{font-weight:650}
.version-pick li .small{display:block}
.doc-links button.link{color:var(--fg);font-weight:600;text-align:left;font-size:inherit}
.doc-links button.link.danger{color:var(--danger)}
.send-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 18px}
.send-bar:empty{display:none}
.comment-bubble .sent{color:inherit;font-weight:700}
.comment-bubble footer{justify-content:flex-start}
.comment-bubble textarea{width:100%;min-height:4em;margin:0 0 6px;background:transparent;border:0;border-bottom:1.5px dashed var(--note-line);font:inherit;color:inherit}

/* Narrow: the page menu opens above the page, under its button (the site's is in its top bar). */
.doc-layout>.nav-toggle{display:none}
@media (max-width:800px){
  .doc-layout>.nav-toggle{display:inline-block;justify-self:start;margin-top:16px}
  .nav-open .doc-nav{position:static;width:auto;height:auto;margin-top:12px;border:1.5px solid var(--line);border-radius:var(--radius)}
}

/* The task panel and Settings section are in the board's pages: no desk, the board's size of type, and as tall as
   they are (the board sizes their frames to them). */
body:has(>.slot){background:none;font-size:14px;min-height:0}
.slot{padding:10px 12px}
.slot h2{font-size:1.1em;margin:0 0 8px}
.slot ul{list-style:none;margin:0;padding:0}
.slot li{padding:3px 0;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
.slot li>a:first-child{font-weight:650}
`
