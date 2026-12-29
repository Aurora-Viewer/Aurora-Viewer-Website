# auroraviewer.com

The website of [Aurora Viewer](https://github.com/Aurora-Viewer/Aurora-Viewer),
at <https://auroraviewer.com>.

The team's own server shows the `main` branch: it looks for a change every two
minutes, so a merged pull request is online a few minutes later. It refuses a
version that does not look like the site, and keeps the one before
([how it works](https://github.com/Aurora-Viewer/Aurora-Hub/blob/main/docs/SERVER.md#the-website)).
The former address, aurora-viewer.org, sends each page to the same page here.

It is a static site: no build step, no framework, no tracking.

```
index.html               home page: one screen, the hero and a short footer
features/index.html      features page: every part of the viewer, section by section
news/index.html          news page: the blog's posts, the latest news, what is new in the current version
news/.post.html          the page of a post of the blog, with places the server fills
news/<post>/, media/,    the first posts, written by the Blog posts workflow: never edit them by hand
news/posts.json
admin/                   the former editor of the blog and its form
download/index.html      download page: one system at a time, install steps, requirements
support/index.html       community and support: report a bug, ideas, FAQ, guides
privacy/, uninstall/,    policy pages, each written in English and French
code-signing/, ai-policy/
assets/css/site.css      styles, colours from the viewer's docs/BRANDING.md
assets/js/site.js        language switch, latest release, news, window tour,
                         drop-down panels, the download page's system picker
assets/fonts/            Inter 400 and 600 (SIL OFL, see LICENSE-Inter.txt), Latin subset
assets/img/              screenshots, logo, icons, social preview
```

Every page carries the same header (EN / FR, Discord, GitHub, Hub, Download), the
same footer and the floating Help and feedback button, which holds the help
links: the header has no menu for them. They are written out in each page: when
you change one, change it in all of them. The home page has a footer of its own, below.

The home page is one screen, with nothing to scroll on a desktop: the hero, and
under it a short footer (`foot-slim`: the links a phone has no menu for, the
policies, the legal line) in place of the full one. Nothing else goes there, and
nothing that makes it taller. A feature is described on the features page,
in its section; the news and what is new in the current version are on the news
page. All of these used to be sections of the home page: `site.js` sends a link
to one of their old anchors (`/#photo`, `/#news`) to the page that has the
section now.

## What updates by itself

- **Version, date and downloads.** On load, each page reads two sources and
  keeps the newest answer: `latest.json` on this site, and the GitHub API for
  the viewer's releases. Both take the newest stable release whose tag starts
  with `v` followed by a digit (so betas and `media-plugins-*` releases are
  skipped). The version and date, the release notes link and, on the download
  page, each system's button, file name, size and SHA-256 link (the `.sha256`
  file next to it), and the file name in the Linux commands follow that
  release. The answer is kept one hour in the visitor's browser; a tab left
  open asks again when it is shown after that hour. An answer older than the
  version written in the page is ignored.
- **`latest.json`.** The `Latest release` workflow
  (`.github/workflows/latest-release.yml`) writes it from the GitHub API, once
  the release has its three downloads, and commits it when it changed. Its
  schedule asks for a run every 15 minutes, but GitHub runs it only a few times
  a day: run it by hand from the Actions tab right after a release. Until then,
  the pages still show the new release to the visitors whose own GitHub API
  call answers: they ask both and keep the newest. Being on this site, the file
  still works for visitors whose GitHub API calls are rate limited (shared
  addresses, VPNs, mobile networks) or blocked by a privacy filter.
- **The visitor's system.** The download page opens on the visitor's system
  (Windows when it cannot tell, for example on a phone) and marks it
  "Detected"; `?os=windows`, `?os=linux` or `?os=macos` picks one.
- **News.** The news page reads `news/en.md` or `news/fr.md` from the viewer
  repository, the same files as the login screen of the viewer, and shows the
  twelve newest items. Write a news item once: it appears in both places. The
  posts of the hub of the kind **News** are in the same list, by date, each with
  its page: they do not reach the login screen. A login item that links to such
  a page is not shown twice.
- **The blog.** See below.

## The blog

The posts are written in Aurora Hub, in **Blog & News**. Every two minutes, the
team's server asks the hub for the published ones, writes a page for each at
`/news/<post>/` with its pictures, and adds them to `news/posts.json` and
`sitemap.xml`. None of that comes into this repository. When the hub is away or
says that it has no post, the site keeps those it has. The program is
[`server/site-posts.py`](https://github.com/Aurora-Viewer/Aurora-Hub/blob/main/server/site-posts.py)
in the hub's repository.

How a post looks is decided here, in `news/.post.html` and `assets/css/site.css`.
That page has the header and the footer of the others, and places to fill:

| Place | What goes there |
|---|---|
| `{{title}}`, `{{summary}}`, `{{url}}`, `{{published}}`, `{{preview}}`… | text, in the head of the page |
| `{{#articles}}` … `{{/articles}}` | once per language of the page: English, and French when there is one |
| `{{language}}`, `{{kind}}`, `{{day}}`, `{{day_words}}`, `{{title}}`, `{{by}}` | text of that article, in its language |
| `{{#cover}}`, `{{#others}}`, `{{#tags}}`, `{{#free}}` … | parts that are there only when the post has them |
| `{{{html}}}`, `{{{picture}}}`, `{{{licence}}}` | HTML the program made |

A place the program does not know makes the server refuse that version of the
site and keep the one before: try a change first, on a copy of this folder.

```bash
python ../aurora-hub/server/site-posts.py take posts https://hub.auroraviewer.com
python ../aurora-hub/server/site-posts.py write posts <the copy>
```

A post in Japanese has a page of its own, `/news/<post>/ja/`, with a link from
one to the other.

### The former editor

It still works, until it is removed. A post that is in both places is the one of
the hub.

The posts are written at <https://auroraviewer.com/admin/>, an editor in the
browser ([Sveltia CMS](https://github.com/sveltia/sveltia-cms), MIT licence): no
Git for the writer. It keeps them in the private
[Aurora-Viewer-Blog](https://github.com/Aurora-Viewer/Aurora-Viewer-Blog)
repository, where a draft is seen by the team only. A post goes to the website
when its **Published** switch is on.

`admin/index.html` loads a fixed version of the editor and colours the Draft
and Published labels of the list; `admin/config.yml` is the form (fields, list,
pictures). The writer signs in with a token of their own GitHub account that
reads and writes that repository only: the page is of no use without one. What
the form writes is read by `.github/scripts/blog_posts.py`: a field changed in
one is changed in the other.

To try the form without signing in, serve this folder on localhost and open
`/admin/` in Chrome or Edge: **Work with Local Repository** edits a clone of the
blog repository on your disk.

The `Blog posts` workflow (`.github/workflows/blog-posts.yml`) reads that
repository with a read-only deploy key (the `BLOG_DEPLOY_KEY` secret; without it
the workflow does nothing), runs `.github/scripts/blog_posts.py` and commits
what changed. The blog repository starts it at each save of a post or a picture
(its `Publish` workflow, with a token that can only start this repository's
workflows): a published post is online a few minutes later. The schedule of the
workflow is only a safety net, since GitHub runs a quarter-hour schedule of this
repository a few times a day. It can also be run by hand from the Actions tab.
The script writes, and removes when a post is no longer published:

- `news/<post>/index.html`, one page per post, at the address of the post's file
  name. It takes the head, header and footer of `news/index.html`: change them
  there, the posts follow at the next run.
- `news/media/`, the pictures those posts use: at most 1600 pixels wide, as
  WebP, without their metadata.
- `news/posts.json`, the list the news page shows above the news.
- the `/news/<post>/` lines of `sitemap.xml`.

Only the editor's formatting reaches a page (headings, lists, quotes, links,
tables, code, pictures of the blog's library and their captions); scripts, frames and pictures
from other sites are left out. A YouTube link alone on a line becomes a player,
which asks nothing of YouTube before the visitor presses play. A post withdrawn
after it was published leaves the site, but stays in this repository's public
history.

To see a post before it is published, with a clone of the blog repository next
to this one (`--drafts` shows the drafts too; do not commit what it writes):

```bash
python .github/scripts/blog_posts.py ../blog . --drafts
```

If the API cannot be reached, the pages keep the values written in their HTML.
After a release, updating them there (version, date, links, file names, and the
sizes with their `data-bytes`) is optional but keeps the pages right for
visitors without JavaScript.

## Languages

English is the text of the HTML. French is in the `FR` table of
`assets/js/site.js`, keyed by each element's `data-i18n` (`data-i18n-aria`,
`data-i18n-alt` and `data-i18n-placeholder` for attributes); a new key goes next
to a related one. The policy pages hold both languages and show one. The
language follows the browser, then the visitor's choice (EN / FR buttons), or
`?lang=fr`.

## Images

Scene captures (`world`, `build-land`, `login`, `viewfinder`) are WebP in two
widths (`name-1280.webp`, `name-2560.webp`; `login-1920.webp` for the login
screen), used through `srcset`; window
captures (`win-*.webp`) are single files at their native size, like
`photo-looks.webp`, the photo filters panel (the viewer's
`docs/screenshots/photo-looks.webp`). To replace one,
overwrite the files, keeping the names, and update the image's `width` and
`height` in the HTML if its size changed. In the photo section, the
`.vf-lock` element is placed over the viewfinder's green AF point in percent
of the picture: move it with a new capture. `og-image.jpg` (1200 × 630) is the
preview shown when the link is shared.

A picture never shows another resident's name, profile or messages, nor a region,
a parcel or a store of the grid: take window captures in the viewer's demo mode
(`AURORA_DEMO=1`), where everything is made up.

## Local preview

```bash
python -m http.server 8080
```

Then open http://localhost:8080.
