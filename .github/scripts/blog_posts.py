"""Write the blog: one page of /news/ per published post of the private Aurora-Viewer-Blog repository.

Usage: python3 blog_posts.py <blog checkout> <site root> [--drafts]

Reads <blog>/posts/*.json (written with the site's editor, /admin/: its form is
admin/config.yml) and
<blog>/media/, and writes in the site:
  news/<slug>/index.html   one page per published post, inside the header and footer of
                           news/index.html, so the pages follow a change made there
  news/media/              the pictures those posts use: resized, as WebP, without metadata
  news/posts.json          the list the news page shows (assets/js/site.js)
  sitemap.xml              its /news/<slug>/ lines; the other lines are left as they are
What it wrote for a post that is no longer published is removed. A page it did not write
(no MARK) is never touched.

A draft (its "published" is not true) never leaves the blog repository, and this script's
output is public (the workflow's log): it never prints the name of a file that may be a
draft. --drafts publishes the drafts too, for a local preview only.

Standard library, plus Pillow for the pictures.
"""

import datetime
import hashlib
import html
import json
import re
import sys
import urllib.parse
import warnings
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is needed for the pictures: python -m pip install pillow")

SITE = "https://aurora-viewer.org"
# Marks a page as written by this script: only those are replaced or removed.
MARK = '<meta name="generator" content="Aurora Viewer blog">'
MEDIA = "/media/"            # how the editor writes a picture of the blog's media/ folder
PICTURES = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_SOURCE = 20 * 1024 * 1024
WIDE, CARD, SHARE = 1600, 800, 1200   # widths: in a post, on a card, in a link preview
MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December")

# A picture too large to be a photo or a screenshot is refused rather than decoded.
warnings.simplefilter("error", Image.DecompressionBombWarning)


def note(message):
    print(message, file=sys.stderr)


def text_of(value):
    return value.strip() if isinstance(value, str) else ""


def slug_of(name, limit=80):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:limit].strip("-")


# ---- The text of a post -------------------------------------------------------

# The editor saves the text as HTML (admin/config.yml: format html). Only what a post needs is
# kept, so that a pasted page cannot bring scripts, styles or frames to the site.
RENAME = {"h1": "h2", "h2": "h3", "h3": "h4", "h4": "h4", "h5": "h4", "h6": "h4",   # the page's h1 is the title
          "b": "strong", "i": "em", "del": "s", "strike": "s"}
KEPT = {"p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "hr", "br",
        "strong", "em", "u", "s", "a", "img", "table", "thead", "tbody", "tr", "th", "td",
        "figure", "figcaption"}
VOID = {"br", "hr", "img"}
# Dropped with everything inside; any other unknown element only loses its tags.
DROPPED = {"script", "style", "iframe", "object", "template", "svg", "math", "noscript",
           "head", "title", "form", "select", "textarea", "button", "audio", "video", "canvas"}
INLINE = {"strong", "em", "u", "s", "code", "a", "br"}
VIDEO = re.compile(
    r"^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:[^#\s]*&)?v=|shorts/|embed/|live/)|youtu\.be/)"
    r"([A-Za-z0-9_-]{11})(?:[?&#]\S*)?$")


class Node:
    def __init__(self, tag, attrs=None):
        self.tag = tag
        self.attrs = attrs or {}
        self.children = []


def safe_link(href):
    href = text_of(href)
    if re.match(r"^(https?://|mailto:)", href, re.I) or re.match(r"^(/(?!/)|#)", href):
        return href
    return ""


def kept_attrs(tag, attrs):
    given = {name.lower(): value or "" for name, value in attrs}
    if tag == "a":
        href = safe_link(given.get("href"))
        return {"href": href} if href else {}
    if tag == "img":
        return {"src": given.get("src", ""), "alt": given.get("alt", "")}
    if tag in ("th", "td"):
        return {name: given[name] for name in ("colspan", "rowspan")
                if re.fullmatch(r"[1-9]\d?", given.get(name, ""))}
    if tag == "ol" and re.fullmatch(r"\d{1,4}", given.get("start", "")):
        return {"start": given["start"]}
    return {}


class Reader(HTMLParser):
    """Builds a tree of the kept elements."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("")
        self.open = [self.root]
        self.dropping = ""
        self.depth = 0

    def handle_starttag(self, tag, attrs):
        if self.dropping:
            if tag == self.dropping:
                self.depth += 1
            return
        if tag in DROPPED:
            self.dropping, self.depth = tag, 1
            return
        tag = RENAME.get(tag, tag)
        if tag not in KEPT:
            return
        node = Node(tag, kept_attrs(tag, attrs))
        self.open[-1].children.append(node)
        if tag not in VOID:
            self.open.append(node)

    def handle_endtag(self, tag):
        if self.dropping:
            if tag == self.dropping:
                self.depth -= 1
                if not self.depth:
                    self.dropping = ""
            return
        tag = RENAME.get(tag, tag)
        if tag not in KEPT or tag in VOID:
            return
        for index in range(len(self.open) - 1, 0, -1):
            if self.open[index].tag == tag:
                del self.open[index:]
                break

    def handle_data(self, data):
        if not self.dropping:
            self.open[-1].children.append(data)


def plain(node):
    if isinstance(node, str):
        return node
    return "".join(plain(child) for child in node.children)


def is_blank(node):
    """Nothing to show: an empty paragraph the editor leaves for a blank line."""
    if isinstance(node, str):
        return not node.strip()
    if node.tag in ("img", "hr"):
        return False
    return all(is_blank(child) for child in node.children)


def holds_picture(node):
    return not isinstance(node, str) and (node.tag == "img" or any(holds_picture(item) for item in node.children))


def video_id(node):
    """The video of a paragraph that is one YouTube link and nothing else."""
    if any(not isinstance(child, str) and child.tag not in ("a", "br") for child in node.children):
        return ""
    match = VIDEO.match(plain(node).strip())
    return match.group(1) if match else ""


def arrange(root, picture):
    """Top level of the text: paragraphs around loose text, figures, tables that scroll, videos.

    A picture alone becomes a figure. The editor writes a picture that has a caption as a
    figure already: it is kept with its caption, or left out with it when its picture is.
    """
    def pictures(node):
        kept = []
        for child in node.children:
            if isinstance(child, str):
                kept.append(child)
                continue
            if child.tag == "img":
                found = picture(child.attrs.get("src", ""), (WIDE,))
                if not found:
                    continue
                shown = found[0]
                child.attrs = {"src": shown["src"], "width": str(shown["w"]), "height": str(shown["h"]),
                               "alt": child.attrs.get("alt", ""), "loading": "lazy", "decoding": "async"}
            else:
                pictures(child)
                if child.tag == "a" and not child.attrs.get("href"):
                    kept.extend(child.children)   # a link that goes nowhere allowed: its text stays
                    continue
            kept.append(child)
        node.children = kept

    pictures(root)
    blocks, loose = [], []

    def flush():
        if loose and not all(is_blank(item) for item in loose):
            paragraph = Node("p")
            paragraph.children = list(loose)
            blocks.append(paragraph)
        loose.clear()

    def only_picture(node):
        shown = [child for child in node.children if not is_blank(child)]
        return len(shown) == 1 and not isinstance(shown[0], str) and (
            shown[0].tag == "img" or (shown[0].tag == "a" and only_picture(shown[0])))

    for child in root.children:
        if not isinstance(child, str) and child.tag == "figcaption":
            child.tag = "p"   # a caption that lost its figure
        framed = (not isinstance(child, str)
                  and (child.tag == "img" or (child.tag in ("a", "p") and only_picture(child))))
        if not framed and (isinstance(child, str) or child.tag in INLINE):
            loose.append(child)
            continue
        flush()
        if framed:
            figure = Node("figure", {"class": "post-img"})
            figure.children = [child] if child.tag != "p" else [item for item in child.children if not is_blank(item)]
            blocks.append(figure)
        elif child.tag == "figure":
            if holds_picture(child):
                child.attrs = {"class": "post-img"}
                child.children = [item for item in child.children if not is_blank(item)]
                blocks.append(child)
        elif child.tag == "table":
            box = Node("div", {"class": "table"})
            box.children = [child]
            blocks.append(box)
        elif child.tag == "p" and video_id(child):
            blocks.append(Node("video", {"id": video_id(child)}))
        elif child.tag in ("p", "h2", "h3", "h4", "li") and is_blank(child):
            continue
        else:
            blocks.append(child)
    flush()
    root.children = blocks


PLAY = ('<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>')


def render(node):
    if isinstance(node, str):
        return html.escape(node, quote=False)
    if node.tag == "video":
        link = f"https://www.youtube.com/watch?v={node.attrs['id']}"
        return (f'<div class="video" data-video="{node.attrs["id"]}">'
                f'<a class="btn btn-primary video-play" href="{link}">{PLAY}'
                '<span data-i18n="post.video">Play the video</span></a>'
                '<p class="video-note" data-i18n="post.video.note">The video is loaded from YouTube when you press play.</p>'
                '</div>')
    attrs = "".join(f' {name}="{html.escape(value, quote=True)}"' for name, value in node.attrs.items())
    if node.tag in VOID:
        return f"<{node.tag}{attrs}>"
    inner = "".join(render(child) for child in node.children)
    return f"<{node.tag}{attrs}>{inner}</{node.tag}>"


def body_html(source, picture):
    reader = Reader()
    reader.feed(source)
    reader.close()
    arrange(reader.root, picture)
    return "\n".join(render(block) for block in reader.root.children), plain(reader.root)


# ---- Pictures -----------------------------------------------------------------

class Pictures:
    """Copies the pictures the published posts use to news/media, once each."""

    def __init__(self, blog, site):
        self.source = (blog / "media").resolve()
        self.target = site / "news" / "media"
        self.used = set()
        self.done = {}

    def get(self, reference, widths):
        """The picture the editor wrote as /media/<file>, at each width: [{src, w, h}], or None."""
        key = (reference, widths)
        if key not in self.done:
            try:
                self.done[key] = self.publish(reference, widths)
            except Exception as error:   # one bad picture must not stop the other posts
                note(f"A picture of a published post is left out ({type(error).__name__}: {error})")
                self.done[key] = None
        return self.done[key]

    def publish(self, reference, widths):
        reference = text_of(reference)
        if not reference.startswith(MEDIA):
            # Not a picture of the blog (another site's, or pasted data): never loaded from elsewhere.
            return None
        name = urllib.parse.unquote(reference[len(MEDIA):].split("?")[0].split("#")[0])
        parts = name.split("/")
        if "\\" in name or any(part in ("", ".", "..") for part in parts):
            return None
        path = self.source.joinpath(*parts)
        if (path.is_symlink() or not path.is_file() or self.source not in path.resolve().parents
                or path.suffix.lower() not in PICTURES or path.stat().st_size > MAX_SOURCE):
            return None
        data = path.read_bytes()
        stem = f"{slug_of(path.stem, 40) or 'picture'}-{hashlib.sha256(data).hexdigest()[:12]}"
        with Image.open(path) as opened:
            if opened.format not in ("JPEG", "PNG", "WEBP", "GIF"):
                return None
            if getattr(opened, "is_animated", False):
                # An animation is kept as it is.
                return [self.save(f"{stem}{path.suffix.lower()}", lambda: data, opened.width, opened.height)] * len(widths)
            image = ImageOps.exif_transpose(opened)
            image = image.convert("RGBA" if image.mode in ("P", "LA", "PA", "RGBA") or "transparency" in image.info else "RGB")
        made = []
        for width in widths:
            share = width == SHARE
            wide = min(width, image.width)
            high = max(1, round(image.height * wide / image.width))

            def encode(share=share, wide=wide, high=high):
                sized = image if (wide, high) == image.size else image.resize((wide, high), Image.Resampling.LANCZOS)
                out = BytesIO()
                if share:   # a link preview: JPEG, which every site that shows previews reads
                    sized.convert("RGB").save(out, "JPEG", quality=85, optimize=True, exif=b"")
                else:
                    sized.save(out, "WEBP", quality=82, method=6, exif=b"", icc_profile=None)
                return out.getvalue()

            made.append(self.save(f"{stem}-{wide}{'.jpg' if share else '.webp'}", encode, wide, high))
        return made

    def save(self, name, content, width, height):
        """A name holds the source's hash and the width: a file already there is the same picture."""
        self.used.add(name)
        file = self.target / name
        if not file.is_file():
            self.target.mkdir(parents=True, exist_ok=True)
            file.write_bytes(content())
        return {"src": f"/news/media/{name}", "w": width, "h": height}

    def sweep(self):
        if not self.target.is_dir():
            return
        for file in self.target.iterdir():
            if file.is_file() and file.name not in self.used:
                file.unlink()
        if not any(self.target.iterdir()):
            self.target.rmdir()


# ---- Posts --------------------------------------------------------------------

def read_posts(blog, drafts):
    """The published posts, newest first. Counts what is left out, without naming it."""
    posts, held, unreadable = [], 0, 0
    folder = blog / "posts"
    for path in sorted(folder.glob("*.json")) if folder.is_dir() else []:
        try:
            data = json.loads(path.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError):
            unreadable += 1
            continue
        if not isinstance(data, dict):
            unreadable += 1
            continue
        if data.get("published") is not True and not drafts:
            held += 1
            continue
        slug = slug_of(path.stem)
        title = text_of(data.get("title"))
        try:
            date = datetime.date.fromisoformat(text_of(data.get("date"))[:10])
        except ValueError:
            date = None
        if not slug or slug == "media" or not title or not date:
            note(f"Published post left out (no title, no date, or a file name the site cannot use): {path.name}")
            continue
        if any(post["slug"] == slug for post in posts):
            note(f"Published post left out, another one has the same address: {path.name}")
            continue
        french = data.get("fr") if isinstance(data.get("fr"), dict) else {}
        posts.append({
            "slug": slug, "date": date, "title": title,
            "summary": text_of(data.get("summary")), "cover": text_of(data.get("cover")),
            "body": text_of(data.get("body")),
            "title_fr": text_of(french.get("title")), "summary_fr": text_of(french.get("summary")),
            "body_fr": text_of(french.get("body")),
        })
    posts.sort(key=lambda post: (post["date"], post["slug"]), reverse=True)
    if unreadable:
        note(f"{unreadable} post file(s) could not be read (names not shown: they may be drafts)")
    return posts, held


def shorten(text, limit=200):
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(",;:.") + "…"


def quoted(text):
    return html.escape(text, quote=True)


def swap(page, pattern, replacement, what):
    """Replace the one place of the news page's head that a post's page changes."""
    changed, count = re.subn(pattern, lambda _: replacement, page, count=2)
    if count != 1:
        sys.exit(f"news/index.html changed: {what} was found {count} time(s) instead of once. "
                 "Nothing was written; update .github/scripts/blog_posts.py.")
    return changed


def frame(site):
    """What surrounds <main> in news/index.html: the head, the header, the footer."""
    page = (site / "news" / "index.html").read_text(encoding="utf-8").replace("\r\n", "\n")
    opening, closing = page.find('<main id="main">'), page.find("</main>")
    if opening < 0 or closing < opening:
        sys.exit("news/index.html changed: its <main> was not found. Nothing was written.")
    return page[:opening], page[closing + len("</main>"):]


def article(post, picture, french):
    """One language of a post. Its French fields fall back on the main ones, one by one."""
    title = (french and post["title_fr"]) or post["title"]
    summary = (french and post["summary_fr"]) or post["summary"]
    text, words = body_html((french and post["body_fr"]) or post["body"], picture)
    date = post["date"]
    shown = f"{MONTHS[date.month - 1]} {date.day}, {date.year}"
    lines = [
        '<header class="post-head">',
        f'<p class="post-date"><time datetime="{date.isoformat()}" data-date>{shown}</time></p>',
        f'<h1 class="policy-title">{html.escape(title, quote=False)}</h1>',
    ]
    if summary:
        lines.append(f'<p class="lead">{html.escape(summary, quote=False)}</p>')
    lines.append("</header>")
    cover = picture(post["cover"], (WIDE, CARD, SHARE)) if post["cover"] else None
    if cover:
        wide, card = cover[0], cover[1]
        lines.append(
            f'<figure class="post-cover"><img src="{wide["src"]}" srcset="{card["src"]} {card["w"]}w, {wide["src"]} {wide["w"]}w" '
            f'sizes="(max-width: 900px) 100vw, 820px" width="{wide["w"]}" height="{wide["h"]}" alt="" fetchpriority="high"></figure>')
    if text:
        lines += ['<div class="post-body">', text, "</div>"]
    return {"title": title, "summary": summary or shorten(words) or title, "cover": cover, "html": "\n".join(lines)}


def page_of(post, head, foot, picture):
    english = article(post, picture, False)
    both = bool(post["title_fr"] or post["summary_fr"] or post["body_fr"])
    french = article(post, picture, True) if both else english
    url = f"{SITE}/news/{post['slug']}/"
    cover = english["cover"]
    share = cover[2] if cover else {"src": "/assets/img/og-image.jpg", "w": 1200, "h": 630}

    head = swap(head, r'data-title-en="[^"]*" data-title-fr="[^"]*"',
                f'data-title-en="{quoted(english["title"])} | Aurora Viewer" data-title-fr="{quoted(french["title"])} | Aurora Viewer"',
                "the page titles of <html>")
    head = swap(head, r"<title>[^<]*</title>",
                f'{MARK}\n<meta property="article:published_time" content="{post["date"].isoformat()}">\n'
                f'<title>{html.escape(english["title"], quote=False)} | Aurora Viewer</title>', "<title>")
    head = swap(head, r'<meta name="description" content="[^"]*">',
                f'<meta name="description" content="{quoted(english["summary"])}">', "the description")
    head = swap(head, r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">', "the canonical link")
    head = swap(head, r'<meta property="og:type" content="[^"]*">', '<meta property="og:type" content="article">', "og:type")
    head = swap(head, r'<meta property="og:title" content="[^"]*">',
                f'<meta property="og:title" content="{quoted(english["title"])}">', "og:title")
    head = swap(head, r'<meta property="og:description" content="[^"]*">',
                f'<meta property="og:description" content="{quoted(english["summary"])}">', "og:description")
    head = swap(head, r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">', "og:url")
    head = swap(head, r'<meta property="og:image" content="[^"]*">',
                f'<meta property="og:image" content="{SITE}{share["src"]}">', "og:image")
    head = swap(head, r'<meta property="og:image:width" content="[^"]*">',
                f'<meta property="og:image:width" content="{share["w"]}">', "og:image:width")
    head = swap(head, r'<meta property="og:image:height" content="[^"]*">',
                f'<meta property="og:image:height" content="{share["h"]}">', "og:image:height")
    # The news page's header lies over its picture; a post has none.
    head = swap(head, r'<header class="nav nav-over">', '<header class="nav">', "the header")

    main = ['<main id="main" class="policy-page post-page">', '  <div class="wrap">',
            '    <p class="crumbs"><a href="/" data-i18n="crumb.home">Home</a> <span aria-hidden="true">/</span> '
            '<a href="/news/" data-i18n="nav.news">News</a></p>']
    if both:
        main += ['    <article class="policy post" lang="en" data-lang-block="en">', english["html"], "    </article>",
                 '    <article class="policy post" lang="fr" data-lang-block="fr" hidden>', french["html"], "    </article>"]
    else:
        main += ['    <article class="policy post">', english["html"], "    </article>"]
    main += ['    <p class="post-end"><a class="arrow-link" href="/news/" data-i18n="post.all">← All news</a></p>',
             "  </div>", "</main>"]

    entry = {"url": f"/news/{post['slug']}/", "date": post["date"].isoformat(),
             "title": english["title"], "summary": english["summary"]}
    if both:
        entry["title_fr"], entry["summary_fr"] = french["title"], french["summary"]
    if cover:
        entry["cover"] = cover[1]
    return head + "\n".join(main) + foot, entry


def write(path, content):
    """Write a text file only when it changed. Returns whether it did."""
    data = content.encode("utf-8")
    if path.is_file() and path.read_bytes().replace(b"\r\n", b"\n") == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return True


def sitemap(site, entries):
    """The /news/<slug>/ lines of sitemap.xml are this script's; every other line is kept."""
    path = site / "sitemap.xml"
    if not path.is_file():
        return
    raw = path.read_bytes()
    ending = "\r\n" if b"\r\n" in raw else "\n"
    lines = raw.decode("utf-8").replace("\r\n", "\n").split("\n")
    own = re.compile(rf"^\s*<url><loc>{re.escape(SITE)}/news/[^/<]+/</loc></url>\s*$")
    lines = [line for line in lines if not own.match(line)]
    closing = next((index for index, line in enumerate(lines) if "</urlset>" in line), -1)
    if closing < 0:
        note("sitemap.xml has no </urlset>: left as it is")
        return
    lines[closing:closing] = [f"  <url><loc>{SITE}{entry['url']}</loc></url>" for entry in entries]
    data = ending.join(lines).encode("utf-8")
    if data != raw:
        path.write_bytes(data)


def main(arguments):
    drafts = "--drafts" in arguments
    folders = [argument for argument in arguments if not argument.startswith("--")]
    if len(folders) != 2:
        sys.exit(__doc__)
    blog, site = Path(folders[0]), Path(folders[1])
    news = site / "news"
    head, foot = frame(site)
    posts, held = read_posts(blog, drafts)
    pictures = Pictures(blog, site)

    pages, entries = {}, []
    for post in posts:
        folder = news / post["slug"]
        existing = folder / "index.html"
        if folder.exists() and not (existing.is_file() and MARK in existing.read_text(encoding="utf-8", errors="replace")):
            note(f"Published post left out, news/{post['slug']}/ is a page of the site")
            continue
        pages[post["slug"]], entry = page_of(post, head, foot, pictures.get)
        entries.append(entry)

    # Everything is ready: only now is the site changed.
    for folder in sorted(news.iterdir()):
        page = folder / "index.html"
        if (folder.is_dir() and folder.name not in pages and page.is_file()
                and MARK in page.read_text(encoding="utf-8", errors="replace")):
            page.unlink()
            if not any(folder.iterdir()):
                folder.rmdir()
    for slug, content in pages.items():
        write(news / slug / "index.html", content)
    pictures.sweep()
    write(news / "posts.json", json.dumps(entries, ensure_ascii=False, indent=2) + "\n")
    sitemap(site, entries)
    print(f"{len(entries)} post(s) published, {held} draft(s) kept in the blog repository")


if __name__ == "__main__":
    main(sys.argv[1:])
