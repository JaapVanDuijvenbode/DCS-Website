# Dutch Cloud Solutions website

Static website for Dutch Cloud Solutions BV: a home page plus one page per practice. Plain HTML, CSS and JavaScript, no framework, no third-party requests until a visitor presses play on the video. A small Python script assembles the pages from shared parts; the built HTML is committed, so the host serves it with no build step.

> **Executive Leadership in GTM, Project Management and Software Development for Independent Software Vendors**

## Structure

```
index.html                     Home (built)
gtm-growth/index.html          GTM & Growth (built)
microsoft-co-sell/index.html   Microsoft co-sell specialty (built)
project-management/index.html  Project management (built)
software-development/index.html Software development (built)
use-case/index.html            Use case (built)
src/pages/                     Page sources: a META block (JSON) plus the page content
src/blocks/                    Sections shared or reused by pages (services, about, contact, use case, ...)
src/partials/                  Head, header, footer, logo sprite, home-only JSON-LD and redirects
scripts/build.py               Builds every page and sitemap.xml from src/
assets/css/styles.css          Design tokens (light and dark) and all styles
assets/js/main.js              Motion and interactions (no dependencies)
assets/fonts/, assets/img/, assets/video/
web.config, .htaccess          Server rules; hide .git, docs, src, scripts and Markdown
docs/BRAND.md                  Website brand rules (not served)
```

## Pages

| URL | Page | What it carries |
| --- | --- | --- |
| `/` | Home | Hero with video, three practices, the method, Microsoft co-sell teaser, use case teaser, About, contact form |
| `/gtm-growth/` | GTM & Growth | Outcomes, GTM engine diagram, 90-day plan on Assess, Design, Launch, Operate, scorecard, offers |
| `/microsoft-co-sell/` | Microsoft co-sell | Co-sell ladder with sources, deliverables, method, offers |
| `/project-management/` | Project management | Delivery flow and weekly briefing diagram, capabilities, offers |
| `/software-development/` | Software development | AI-integrated lifecycle, focus areas, technology stack, offers |
| `/use-case/` | Use case | Engineering firm: placement flow, Sovereignty Spectrum, AI activation via MCP, outcome |

Links to sections of the former single page (`/#gtm`, `/#software`, ...) are sent to the matching page by a small script on the home page.

## Edit and build

1. Edit the source in `src/pages/`, `src/blocks/` or `src/partials/` (never the built `index.html` files; the next build overwrites them).
2. Run `python3 scripts/build.py` (Python 3, no packages needed).
3. Preview, then commit both `src/` and the built pages.

**Add a page.** Copy a file in `src/pages/`, change its META (`out`, `path`, `title`, `description`, `nav`, `hero`, `cta`, `next`), add it to `NAV` in `scripts/build.py` if it belongs in the menu, and build. The sitemap updates itself.

## Preview locally

Any static server works. From the repository root:

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

Opening `index.html` directly from disk also works, but a local server is closer to production.

## Common updates

**Set the YouTube video.** In `src/blocks/modal.html`, find `data-youtube-id="YOUR_YOUTUBE_ID"` on the `<dialog id="video-modal">` element and replace the placeholder with the video ID (the part after `v=` in a YouTube URL). Until then the Watch video button opens a "coming soon" panel. Videos load from `youtube-nocookie.com` only after the visitor presses play.

**Change a 3D hero scene.** Scenes live in `assets/js/hero3d.js`, one function per page (`scenes.home`, `scenes.gtm`, `scenes.microsoft`, `scenes.pm`, `scenes.software`, `scenes.usecase`). A page picks its scene from `nav` in its META, or from an explicit `"scene"` key. Labels in a scene are plain strings near the top of each function. Bump `ASSET_VERSION` in `scripts/build.py` after changing JS or CSS.

**Replace the hero background video.** Overwrite `assets/video/hero-loop.mp4` and `assets/video/hero-poster.jpg`. Keep the clip muted, 8 to 15 seconds, seamlessly looping, H.264 MP4 and under about 5 MB. Dark footage works best; the overlay keeps white text readable. Example encode:

```bash
ffmpeg -i source.mov -t 12 -an -vf "scale=1920:-2" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -movflags +faststart assets/video/hero-loop.mp4
ffmpeg -ss 3 -i assets/video/hero-loop.mp4 -frames:v 1 -q:v 4 assets/video/hero-poster.jpg
```

**Edit an offer.** Offers are `<article class="offer-card">` blocks in the `.model-grid` of each practice page. Each has an eyebrow, a title, one or two sentences and a duration line.

**Edit the 90-day plan.** The plan is the `.plan` block in `src/pages/gtm-growth.html`: four `.plan-col` items (Assess, Design, Launch, Operate), each with a list and a gate line.

**Microsoft program facts.** The co-sell ladder in `src/pages/microsoft-co-sell.html` follows Microsoft Partner Center documentation. Re-check the status names and requirements before publishing and update the "checked" date in the note under the ladder.

**Add a section.** Copy an existing `<section class="section">` block in a page source and give it an `id`. Add `class="reveal"` to elements that should fade in on scroll.

**Founder photo.** Replace `assets/img/founder-jaap.jpg` and `founder-jaap.webp` (portrait, about 850 x 950 px, under 100 KB each). Keep the width and height attributes in `index.html` in step with the new image.

**Company details.** `src/partials/footer.html` carries the legal name, KvK number, VAT ID and contact email; the same details are in `src/partials/jsonld.html`. Update both together.

**Colors and type.** All colors come from the tokens at the top of `styles.css`, with separate light and dark values. Change a token, not an individual rule.

## Deployment

The hosting provider pulls this repository into the web root. Nothing needs building.

- `web.config` (IIS) and `.htaccess` (Apache) stop the server from serving `.git/`, `docs/` and Markdown files, set MIME types for `.woff2`, `.mp4` and `.svg`, and cache assets for 7 days while `index.html` stays fresh.
- After changing CSS or JS, browsers may hold the old file for up to 7 days. To force a refresh, raise `ASSET_VERSION` in `scripts/build.py` and rebuild.
- Update the domain in `scripts/build.py` (`SITE`), `src/partials/` (Open Graph image, JSON-LD) and `robots.txt` if the site will not run on `https://dutchcloudsolutions.com/`.

## Open items

- [ ] YouTube video ID (`data-youtube-id`)
- [ ] Final hero footage (the current loop is a generated placeholder in brand colors: a polder grid at dusk with data pulses)
- [ ] Confirm the production domain

## Content rules

The copy follows the Dutch Cloud Solutions brand guide (summary in `docs/BRAND.md`): US English, no em dashes, the tagline verbatim, the three practices shown as equals, every phase named Assess, Design, Launch or Operate, program and regulatory facts with an as-of date and a linked source, no client or partner names without permission, and no "DCS" abbreviation in visible text.
