# andreasthinks-site — Agent Development Guide

Personal website for Andreas Varotsis. Built with Quarto, deployed via GitHub Actions on push to `main`.

**Live site:** https://andreasthinks.me  
**Repo:** https://github.com/AndreasThinks/AndreasThinks.me  
**Stack:** Quarto + Jupyter notebooks, Bootstrap (Darkly theme), custom CSS

---

## Project Structure

```
andreasthinks-site/
├── index.qmd              ← Homepage with blog listing (scans posts/ only)
├── about.qmd
├── recent_work.qmd        ← Talks, papers, articles — link formal work here
├── _quarto.yml            ← Site config, navbar, format defaults
├── styles.css             ← All custom CSS, theme variables, figure switching
├── includes/
│   └── theme-toggle.html  ← Dark/light mode JS (sets data-theme on <html>)
├── posts/                 ← Blog posts — appears in homepage listing
│   ├── _metadata.yml      ← freeze: true, title-block-banner: true
│   └── <slug>/
│       └── index.ipynb    ← Notebook posts (or .qmd for plain markdown)
├── papers/                ← Working papers and formal write-ups
│   ├── _metadata.yml      ← freeze: true, title-block-banner: true
│   └── <slug>/
│       ├── index.ipynb
│       └── figures/
└── slides/                ← Teaching slides
```

---

## Content Types

### Blog posts (`posts/`)
- Appear in the homepage listing (`index.qmd` scans `contents: posts`)
- `draft: true` in frontmatter renders the post but excludes it from listings and sitemaps (`draft-mode: unlinked` in `_quarto.yml`)
- Use `draft: true` while writing; flip to `false` to publish

### Papers (`papers/`)
- Never appear in the homepage listing (listing only scans `posts/`)
- No draft flag needed — safe from accidental publication
- Link from `recent_work.qmd` under the Papers section
- `freeze: true` is set in `papers/_metadata.yml` so GitHub Actions doesn't try to re-execute notebooks that reference local absolute paths

---

## Dark / Light Theme System

The site defaults to the user's system preference and has a manual toggle (`◐` in the navbar). The theme toggle JS sets `data-theme="dark"` or `data-theme="light"` on the `<html>` element, and `styles.css` has CSS variables for both.

**Design: "Margin".** A quiet notebook look. Content runs in cells; a narrow left margin (`--gutter-w`) carries cell indices (`00`, `01`…) and `§` section marks; the homepage intro is the "active" cell; each post in the listing is an input block (title, subtitle, `#tags`) followed by a `↳` output (the excerpt). Fonts: IBM Plex Sans + IBM Plex Mono. The margin collapses below 768px.

**Key CSS variables** (defined in `styles.css` for `:root`, the light system preference, `[data-theme="dark"]` and `[data-theme="light"]`):
- Background `--bg-primary`: `#111317` (dark) / `#f7f8fa` (light)
- Cell surface `--cell`: `#1a1d23` / `#eff1f5`
- Text `--text-primary`: `#e6e8ec` / `#16181d`; muted `--text-muted`, meta `--text-meta`
- Rail/accent `--rail`: `#8b93ff` / `#4f5bd5`; links `--accent`: `#9aa2ff` / `#3f4bc4`
- `--font-body`, `--font-mono`, `--radius-*`

Use these tokens rather than hard-coded colours so things follow the toggle. The comments extensions (`_extensions/AndreasThinks/open-social-comments`, `mastodon-comments`) style themselves from the same tokens and mount at the end of `#quarto-document-content`.

**Navbar tools:** the theme toggle is appended to `.quarto-navbar-tools`; `styles.css` orders it directly after `#quarto-search` at every width. If you change the navbar, check 1440 / 992 / 991 / 390 / 320px for overlap.

Earlier design explorations (ten alternative themes with previews) live in `_theme-explorations/` — underscore-prefixed, so Quarto ignores them.

### Homepage atlas

The homepage map of the blog sits at the top of the right rail (see below), drawn like a terminal screen. Each topic is a "territory" made of coloured dots, posts are `◆` glyphs, and moving the cursor opens a lens that spreads nearby posts apart and shows their titles. The crosshair snaps to the post a click would open, and a vim-style status line along the bottom names it. Once the map has focus, ←/→ (or h/l) step through posts and Enter opens one. Hovering a point lights its post in the feed, and hovering a post lights its point. The topic buttons under the map filter the feed. It needs no API key:
- `scripts/post_map.py` runs as a Quarto `pre-render` step and writes `post-map.json` (gitignored, copied to the site as a resource). It holds topics, posts and links. Links join each post to its two nearest posts by TF-IDF + SVD text similarity, and to every post it shares a tag with. It uses numpy and PyYAML only.
- Topics and their names live in `topics.yml`. A post joins the topic it shares most tags with; a post with no topic tags joins the topic its text is closest to. The build prints any tag that is in neither a topic nor `ignore`, so new tags get filed by hand. A topic with no posts yet stays off the map. There are five territory colours (`--atlas-k1`…`--atlas-k5` in `styles.css`); a sixth topic would reuse the first.
- `includes/post-atlas.js` lays the graph out with a vendored `includes/d3-force.min.js` (about 17KB) and draws it on a canvas. Styles are in the "Homepage atlas" section of `styles.css`.

### Full-screen map

A button in the atlas's corner (`includes/atlas-full.js`) grows the map out of its box to fill the screen, in the same terminal look: a dot grid, each topic a "hill" of dotted contour lines, posts as `◆`, the same status line. Beside it, a list shows the posts currently in view; dragging or zooming the map updates it. Topic keys fly to a hill, a brush along the bottom picks a span of years, ←/→ step through posts and Enter opens one. Esc, the close button or Back shrinks it again, and `#map` links straight to it. Posts, dates and excerpts are read from the Blog Feed listing on the page, and topics and links from `post-map.json`. It needs the full d3 (`includes/d3.min.js`, v7, about 280KB), which only loads when someone reaches for the button. Styles are in the "Homepage full map" section of `styles.css`.

### Topic suggestions

Topics stay curated by hand in `topics.yml`, but `scripts/post_map.py` prints suggestions with each build (and keeps them in `post-map.json` under `suggestions`): groups of posts that fit no topic well but sit close together (maybe a new topic), and posts whose text is clearly closer to another topic's posts (maybe retag). Nothing changes until `topics.yml` or a post's tags are edited. The thresholds are `LOOSE`, `TOGETHER` and `CLOSER` at the top of `suggest()`.

### Homepage layout and recent projects

`index.qmd` sets `body-classes: home-page`, which swaps Quarto's three-column grid for our own: the intro cell (`00`) across the top as a compact masthead with quick links, then the Blog Feed beside a 370px right rail that stays in view as you scroll. `includes/home-rail.js` also tightens the feed: it moves each post's date and reading time into its tag line, marks the year in the margin, and adds the post count to the heading. The rail holds the atlas, a **Recent projects** list and the listing's categories (folded), which `includes/home-rail.js` moves out of Quarto's margin column. Below 992px it becomes one column, with the atlas and project names above the feed. Styles are in the "Homepage layout" section of `styles.css`.

- **To change the projects, edit `projects.yml`.** Each one has a title, `path` (a public project destination or published post), a one-line `description`, a `status` (`live`, `wip` or `released`, shown as a green, amber or blue light) and `links`. Keep the curated list to four projects. External project destinations are supported; only matching published posts receive atlas/feed highlighting. Never link a draft as a project's write-up.
- `index.qmd` loads `projects.yml` with `metadata-files` and `includes/projects.lua` draws the list in place of the empty `#projects` div. It isn't a second Quarto listing on purpose: a second listing joins the category filter, so picking a category hid every project.
- Hovering a project lights its post on the atlas and in the feed (`includes/post-atlas.js`), and each project's post in the feed gets a small "● project" tag (`includes/home-rail.js`).

### Figures must work in both modes

**Markdown image references** (papers, static images): generate two PNGs and use CSS classes:

```markdown
:::{.dark-fig}
![Caption](figures/fig_dark.png)
:::
:::{.light-fig}
![Caption](figures/fig_light.png)
:::
```

CSS classes `.dark-fig` and `.light-fig` are already defined in `styles.css`.

**Dark matplotlib style:**
```python
plt.rcParams.update({
    'figure.facecolor': '#1a1a2e', 'axes.facecolor': '#16213e',
    'text.color': '#e0e0e0', 'axes.labelcolor': '#e0e0e0',
    'xtick.color': '#e0e0e0', 'ytick.color': '#e0e0e0',
})
# Accents: '#00d4ff' primary, '#00ff9f' secondary, '#ff6b6b' alert, '#666688' muted
```

**Light matplotlib style:**
```python
plt.rcParams.update({
    'figure.facecolor': 'white', 'axes.facecolor': '#f8f9fa',
    'text.color': '#1a1a2e', 'axes.labelcolor': '#1a1a2e',
    'xtick.color': '#333344', 'ytick.color': '#333344',
})
# Accents: '#1d6fa4' primary, '#2a9d5c' secondary, '#cc3333' alert, '#888899' muted
```

**Code cell output figures** (embedded matplotlib PNGs in notebooks): can't serve two variants. Tag the cell with `# | classes: dark-plot` and the CSS filter handles inversion in light mode. The `.dark-plot` CSS class is already defined in `styles.css`.

```python
# | echo: false
# | classes: dark-plot
# | fig-cap: "Your caption"
import matplotlib.pyplot as plt
# ... dark-style figure code ...
```

---

## Notebook Posts: Build Pattern

Build notebooks via a Python script to avoid JSON escaping nightmares. Never hand-write the JSON.

```python
import json
nb = {"nbformat": 4, "nbformat_minor": 5,
      "metadata": {"kernelspec": {"display_name": "AI Productivity (uv)",
                                   "language": "python", "name": "ai_productivity"},
                   "language_info": {"name": "python", "version": "3.11.0"}},
      "cells": []}

def raw(src): return {"cell_type": "raw",   "metadata": {}, "source": src, "id": "r%02d" % len(nb["cells"])}
def md(src):  return {"cell_type": "markdown","metadata": {}, "source": src, "id": "m%02d" % len(nb["cells"])}
def code(src):return {"cell_type": "code",   "metadata": {}, "source": src, "outputs": [], "execution_count": None, "id": "c%02d" % len(nb["cells"])}
```

**Execute before committing:**
```bash
/home/andreasclaw/.hermes/hermes-agent/venv/bin/jupyter nbconvert \
  --to notebook --execute --inplace \
  --ExecutePreprocessor.kernel_name=ai_productivity \
  --ExecutePreprocessor.timeout=180 \
  /home/andreasclaw/projects/andreasthinks-site/posts/<slug>/index.ipynb
```

Use absolute paths with nbconvert — relative paths silently fail with "matched no files".

---

## Known Pitfalls

**No `\n` inside string literals in code cells.**
The notebook build script writes Python source into JSON strings. A `\n` becomes a literal newline which Python parses as an unterminated string:
```python
# BAD  →  SyntaxError at execution time
ax.set_xticklabels(['Pre\n(2022)', 'Post\n(2024)'])
# GOOD
ax.set_xticklabels(['Pre (2022)', 'Post (2024)'])
```

**Raw cell metadata must be `{}`, not a nested dict.**
`{"format": {"html": {...}}}` fails nbformat validation. The YAML frontmatter goes in `source`, not in `metadata`.

**Save figures to the post directory, not `/tmp/`.**
`/tmp/` is not committed. Put figures in `posts/<slug>/figures/` or `papers/<slug>/figures/`.

**Papers with absolute data paths won't execute on CI.**
Set `freeze: true` in the cell or in `papers/_metadata.yml`. Pre-execute locally and commit the outputs. CI uses frozen outputs rather than re-running.

---

## Deployment

`git push` to `main` triggers GitHub Actions which runs `quarto render` and publishes to GitHub Pages. No manual steps needed.

Draft posts (draft: true) render and deploy — they're just excluded from listings and sitemaps. They're accessible at their URL and useful for sharing before full publication.

---

## Adding a New Paper

1. Create `papers/<slug>/` and copy figures in
2. Write `papers/<slug>/index.ipynb` with proper frontmatter
3. Add `freeze: true` + `title-block-banner: true` in `papers/_metadata.yml` (already there)
4. Execute locally, commit with outputs
5. Add entry to `recent_work.qmd` under Papers:
   ```markdown
   - [Title (Year)](../../papers/<slug>/index.html) — One-line description.
   ```
6. Push

*Last updated: September 2026*
