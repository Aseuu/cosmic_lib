# Cosmic Library

An independent, free directory of the best open learning resources in science and technology. Static site: HTML, CSS, vanilla JavaScript and JSON. No framework, backend, build step or tracking.

## What is included
- A free education path from primary school to university: Start here, Curriculum (4 stages, grade pages from Kindergarten to Grade 12, subjects, topics and subtopics), 16 university subjects, 19 learning paths (including 7 self-study degree plans), the OSSU Computer Science curriculum, Books, Courses, Discovery, an Arabic page, instant search and a progress tracker saved in the browser.
- About 680 resources. Links have not been verified by a person; run `node tools/check.js --links` and fix failures before publishing.

## Polish
Animated starfield (dark mode), card and page transitions, a typewriter headline, count-up stats, a completion toast when you finish a set, back-to-top, and a footer. All animation turns off for visitors who prefer reduced motion.

## Run locally
```
python3 -m http.server 8000
```
Open http://localhost:8000. Use a server (not a double-clicked file) so the JSON loads and progress can be saved.

## Structure
```
index.html          single page; views are switched by the URL hash (#/subjects, #/ossu ...)
css/style.css       theme colors are variables at the top
js/app.js           search, views, progress tracker (one file)
data/library.json   subjects, resources, learning pathways
data/ossu.json      OSSU curriculum (from the official README, v8.0.0)
data/curriculum.json  school-to-university tree: stages > subjects > topics > subtopics
data/explore.json     fun facts, YouTube channels by field, documentaries, interactive sites, citizen science
data/creator.json   creator name, bio, email, website, github (shown on About)
tools/check.js      data validator and link checker
assets/favicon.svg
PROJECT_STATUS.md   what is done and what is next
```

## Curriculum tree (primary to university)
`data/curriculum.json` has four stages (primary, middle, high, university). Each subject holds topic nodes: `{"n":"name","k":["keyword",...],"c":[child nodes]}`. A topic with no children lists every resource whose `stage` includes that stage and whose title, description or tags contain one of its keywords (university subjects also filter by `subject`). To place a resource, give it a `stage` list (default is `["university"]`) and tags that match a topic. `node tools/check.js` fails if any topic would be empty.

Each stage can also hold a `grades` list (`{id,n,age,focus,core:[{s:"Subject",ids:[resource ids]}]}`) shown at `#/grade/<stage>/<id>`.

## Themes
Dark mode (cyberpunk terminal) is the default; light mode is a warm golden-retriever palette. Both are CSS variables at the top of `css/style.css` (`:root` and `:root[data-theme="light"]`). The choice is saved in the browser by the toggle in the header (`js/theme.js` applies it before the page paints).

## Core vs specialized vs Explore
Subjects have a `group` in `library.json`: `core` (school and university fundamentals), `specialized` (AI, cybersecurity, electronics, engineering) or `explore`. Resources whose `stage` is only `["explore"]` appear on the Explore page and are left out of the overall progress bar. Edit `data/explore.json` to change Explore sections (groups list resource ids).

## Common edits
- **Add a resource:** append an object to `resources` in `data/library.json` (fields: id, title, provider, type, subject, level, description, url, access, language, tags). The `id` must be unique and `subject` must match a subject id.
- **Add a subject:** add `{id, name, intro}` to `subjects`, then give it resources.
- **Add a learning path:** add `{id, name, steps:[[resourceId, "why this step"], ...]}` to `pathways`.
- **Creator info:** edit `data/creator.json`: name, bio, email, website, github, `social` (a list like `[{"label":"X","url":"https://..."}]`) and `photo` (a file you put in `assets/`, e.g. `assets/me.jpg`). Leave a field empty to hide it.
- **Theme:** change the CSS variables in `:root` of `css/style.css`.
- A tag of `safety` on a resource shows a safety-critical note.

## Language policy
Only English, Arabic and German resources belong in the library. `tools/check.js` fails on any other `language` value, the website ignores them, and `tools/maintain.js` skips discovered pages in other languages and lists live pages whose `lang` attribute is something else.

## Keeping links fresh (automatic)
`tools/maintain.js` (Node 18+, no installs) checks every resource and keeps the site free of dead links.
```
node tools/maintain.js --fix --strict   # first run: check all links, fix moved pages, hide dead ones
node tools/maintain.js --fix            # regular run (a link must fail twice before it is hidden, except 404/410)
node tools/maintain.js --discover       # find new resources from tools/sources.json -> data/candidates.json
node tools/maintain.js --discover --auto-add --max-add 10   # also add verified new finds (marked "auto": true)
node tools/maintain.js --add inbox.txt  # add your own URLs (see data/inbox.example.txt)
node tools/maintain.js --prune          # remove dead resources from the data files (kept in data/removed.json)
```
What it does:
- **Dead links:** results go to `data/link-status.json`; the website hides any resource marked `dead`, and cards show "Link checked <date>". Sites that block bots (403, 429 and similar) are marked `uncertain` and stay visible.
- **Moved pages:** a permanent redirect on the same site updates the URL (`--fix`); redirects to another domain, and pages whose title changed, are listed in `data/link-report.md` for you to review.
- **New resources:** `tools/sources.json` lists curated pages (OSSU repos, free-book lists). New links found there are checked, given a title and description from the page, and added when `--auto-add` is used. Review auto-added items (they have `"auto": true` and the tag `auto-discovered`) and adjust level, stage and tags.
- **Fully automatic:** `.github/workflows/maintain.yml` runs this every Monday on GitHub, validates the data and commits the result. You can also start it by hand from the Actions tab.
- **Limits:** it cannot judge quality or decide what belongs in a curriculum, so new finds need a human look; run it from a normal internet connection, not behind a filter.

## Validate and check links
```
node tools/check.js          # JSON, duplicate ids, subjects, pathway ids, URL format
node tools/check.js --links  # also request every external URL (Node 18+, needs internet)
```
Some sites block automated requests, so review failures by hand.

## Progress and memory
Done items, followed subjects and an optional name are stored in the browser's localStorage. Nothing is sent to a server. Progress is per browser and device; the My progress page has a backup code to move it elsewhere. Clearing site data erases it.

## Deploy
Upload the folder to GitHub Pages, Netlify or any static host. All paths are relative, so subdirectories work. If you change `Content-Security-Policy` in `index.html`, keep scripts and styles on `'self'`.

## Technical decisions
- One JS file and one page keep it light; links and text are built with `textContent` (no innerHTML, no eval) and URLs must be http/https.
- Search is a small weighted match over title, tags, provider, subject, type and level.
- Cache-busting `?v=N` is on the CSS/JS/JSON requests; bump it after edits.

## Status and honesty
Links have not been verified by a person; every card says so. The About page states that the site is independent and not affiliated with the organizations it links to.
