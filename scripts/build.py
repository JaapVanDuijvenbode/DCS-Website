#!/usr/bin/env python3
"""
Build the Dutch Cloud Solutions website from src/ into static HTML.

    python3 scripts/build.py

Each file in src/pages/ starts with a META block (JSON) and then the page's
<main> content. The script wraps it in the shared head, header, footer and,
where asked, the page hero, the closing call-to-action band and the video
dialog. Output goes to the repository root (index.html) or to a folder per
page (gtm-growth/index.html), so URLs stay clean on IIS and Apache.

The built HTML is committed: the hosting provider pulls it as-is, with no
build step on the server. Edit src/, run this script, then commit.
"""
import json
import html
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
SITE = "https://dutchcloudsolutions.com"
ASSET_VERSION = "5"

NAV = [
    ("gtm", "/gtm-growth/", "GTM &amp; Growth"),
    ("microsoft", "/microsoft-co-sell/", "Microsoft co-sell"),
    ("pm", "/project-management/", "Projects"),
    ("software", "/software-development/", "Software"),
    ("usecase", "/use-case/", "Use case"),
    ("about", "/#about", "About"),
]


def partial(name):
    return (SRC / "partials" / name).read_text(encoding="utf-8")


def block(name):
    return (SRC / "blocks" / name).read_text(encoding="utf-8")


def nav_items(active, footer=False):
    out = []
    for key, href, label in NAV:
        cur = ' aria-current="page"' if key == active else ""
        if footer:
            out.append(f'        <a href="{href}"{cur}>{label}</a>')
        else:
            out.append(f'          <li><a href="{href}"{cur}>{label}</a></li>')
    if footer:
        out.append('        <a href="/#contact">Contact</a>')
    return "\n".join(out)


def page_hero(h, scene):
    actions = ""
    if h.get("actions", True):
        second = ""
        if h.get("jump"):
            j = h["jump"]
            second = (f'\n          <a class="btn btn-ghost btn-lg" href="{j["href"]}">{j["label"]}'
                      '\n            <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>\n          </a>')
        actions = ('\n        <div class="hero-actions" data-hero-step="5">'
                   '\n          <a class="btn btn-cta btn-lg" href="/#contact">Talk to us</a>'
                   f'{second}\n        </div>')
    return f'''    <!-- ============ PAGE HERO ============ -->
    <section class="hero hero-sub" data-scene="{scene}" aria-labelledby="page-title">
      <div class="hero-media" aria-hidden="true">
        <canvas class="hero-scene" data-hero-scene="{scene}"></canvas>
        <div class="hero-scrim"></div>
        <div class="hero-grain"></div>
      </div>
      <div class="container hero-inner">
        <p class="eyebrow hero-eyebrow" data-hero-step="1">{h["eyebrow"]}</p>
        <h1 class="hero-title hero-title-sub" id="page-title"><span class="line" data-hero-step="2"><span>{h["title"]}</span></span></h1>
        <p class="hero-descriptor" data-hero-step="4">{h["lead"]}</p>{actions}
      </div>
      <div class="hero-footer container" data-hero-step="6">
        <button class="hero-pause" type="button" aria-label="Pause background animation" aria-pressed="false" data-hero-pause>
          <svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>
          <svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5Z"/></svg>
        </button>
      </div>
    </section>

'''


def cta_band(meta):
    c = meta["cta"]
    nxt = ""
    if meta.get("next"):
        n = meta["next"]
        nxt = (f'\n          <a class="btn btn-ghost btn-lg" href="{n["href"]}">Next: {n["label"]}'
               '\n            <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>\n          </a>')
    return f'''    <!-- ============ CALL TO ACTION ============ -->
    <section class="section section-dark cta-band" aria-labelledby="cta-title">
      <div class="container cta-inner">
        <div class="reveal">
          <p class="eyebrow">Next step</p>
          <h2 id="cta-title">{c["title"]}</h2>
          <p class="lead">{c["lead"]}</p>
        </div>
        <div class="cta-actions reveal">
          <a class="btn btn-cta btn-lg" href="/#contact">Start a conversation</a>{nxt}
        </div>
      </div>
    </section>
'''


def absolutize(text):
    # Asset paths in blocks are written relative to the site root; make them absolute
    return re.sub(r'(src|srcset|href)="assets/', r'\1="/assets/', text)


def include_blocks(text):
    return re.sub(r"<!--@block:([\w-]+)-->", lambda m: block(m.group(1) + ".html"), text)


def build_page(path):
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"\s*<!--META\s*(\{.*?\})\s*-->\s*", raw, re.S)
    if not m:
        raise SystemExit(f"{path.name}: missing META block")
    meta = json.loads(m.group(1))
    body = include_blocks(raw[m.end():])

    url = SITE + meta["path"]
    head = (partial("head.html")
            .replace("{{TITLE}}", meta["title"])
            .replace("{{DESCRIPTION}}", html.escape(meta["description"], quote=True))
            .replace("{{CANONICAL}}", url)
            .replace("{{V}}", ASSET_VERSION)
            .replace("{{EXTRA_HEAD}}", partial("jsonld.html") if meta.get("jsonld") else ""))
    header = partial("header.html").replace("{{NAV}}", nav_items(meta.get("nav")))
    footer = partial("footer.html").replace("{{FOOTER_NAV}}", nav_items(meta.get("nav"), footer=True))

    parts = [head, "<body>\n", partial("logo-sprite.html"), '\n  <a class="skip-link" href="#main">Skip to content</a>\n\n',
             header, '\n  <main id="main">\n\n']
    if meta.get("hero"):
        parts.append(page_hero(meta["hero"], meta.get("scene", meta.get("nav", "home"))))
    parts.append(body.rstrip() + "\n\n")
    if meta.get("cta"):
        parts.append(cta_band(meta))
    parts.append("  </main>\n\n")
    parts.append(footer)
    if meta.get("modal"):
        parts.append("\n" + block("modal.html"))
    parts.append(f'\n  <script src="/assets/js/main.js?v={ASSET_VERSION}" defer></script>\n  <script src="/assets/js/hero3d.js?v={ASSET_VERSION}" defer></script>\n</body>\n</html>\n')

    out = ROOT / meta["out"]
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(absolutize("".join(parts)), encoding="utf-8")
    return meta


def main():
    pages = []
    for p in sorted((SRC / "pages").glob("*.html")):
        meta = build_page(p)
        pages.append(meta)
        print(f"built {meta['out']}")
    # sitemap
    urls = "\n".join(
        f"  <url>\n    <loc>{SITE}{m['path']}</loc>\n    <changefreq>monthly</changefreq>\n"
        f"    <priority>{'1.0' if m['path'] == '/' else '0.8'}</priority>\n  </url>"
        for m in sorted(pages, key=lambda m: (m["path"] != "/", m["path"])))
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n",
        encoding="utf-8")
    print("built sitemap.xml")


if __name__ == "__main__":
    main()
