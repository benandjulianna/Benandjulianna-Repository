# Static Creator Blog (YouTube + Cloudflare Pages)

A clean, fast, **zero-build** static blog designed to link with your YouTube channel and deploy straight to Cloudflare Pages in under a minute.

## What's Included

- **Homepage (`index.html`)** — Hero with your channel link & featured click-to-play YouTube video, live search, tag filter pills, dark/light theme toggle, and responsive post grid.
- **Post Reader (`post.html`)** — Clean typography, embedded privacy-friendly YouTube player (`youtube-nocookie.com`), Markdown formatting (headings, lists, checklists, quotes, code blocks, tables, inline YouTube embeds), copy-link button, Subscribe CTA, and prev/next navigation.
- **Videos Page (`videos.html`)** — Automatically lists every post that has a linked YouTube video.
- **About Page (`about.html`)** — Driven by `site-config.js` with auto-hiding social links.
- **Post Studio (`admin.html`)** — Browser-based Markdown editor with live preview and automatic YouTube URL/ID extraction. Runs 100% locally in your browser.
- **Helper Scripts** — `new-post.ps1` (create a post in one command) and `build-index.ps1` (rebuild `posts/posts.json` & `rss.xml` automatically).
- **Cloudflare Config** — `_headers` (caching + security headers), `.assetsignore`, `robots.txt`, and `rss.xml`.

## 1. Personalize Your Channel

Open **`site-config.js`** and edit:

- `siteName`, `tagline`, `author`, `bio`
- `accentColor` (default `#e11d48`)
- `youtube.channelName`, `youtube.handle`, `youtube.channelUrl`, `youtube.subscribeUrl`
- `youtube.featuredVideoId` (paste an 11-character video ID, or leave blank to automatically feature your latest video post)
- `social` links (leave any field blank to hide it)

## 2. Three Easy Ways to Write Posts

### Option A: Post Studio (in your browser)
Open `admin.html` while previewing the site locally. Fill in the title, paste any YouTube URL (`watch?v=`, `youtu.be/`, `shorts/`), write your Markdown with live preview, then click **Download .md File** (save to `posts/`) and **Download posts.json** (replace `posts/posts.json`).

### Option B: One-command PowerShell script
```powershell
.\new-post.ps1 -Title "My Latest Video" -YouTube "https://youtu.be/VIDEO_ID" -Tags "video,notes"
```
This creates `posts/my-latest-video.md` and automatically updates `posts/posts.json` and `rss.xml`.

### Option C: Edit Markdown directly
Create or edit `.md` files in `posts/`, then run:
```powershell
.\build-index.ps1 -SiteUrl "https://YOUR-SITE.pages.dev" -SiteTitle "Your Name"
```

## 3. Preview Locally

Because browsers block `fetch()` over `file://`, preview with any tiny local server:

```powershell
# Built-in Windows helper (no installs required!)
.\preview.ps1

# Or Python / Cloudflare Wrangler
python -m http.server 8000
npx wrangler pages dev .
```

Then visit `http://localhost:8000`.

## 4. Deploy to Cloudflare

### Drag & Drop (fastest)
1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Go to **Workers & Pages** → **Create** → **Pages** → **Upload assets**.
3. Give your project a name and drag this entire folder onto the upload area.
4. Click **Deploy site** — done!

*(Tip: you can delete `admin.html` before deploying if you prefer not to publish the editor page, though it has no backend, password, or server write access.)*

### GitHub Auto-Deploy (best for frequent posting)
1. Push this folder to a GitHub repository.
2. In Cloudflare **Workers & Pages**, choose **Connect to Git** and select the repo.
3. Leave **Build command** empty and set **Build output directory** to `/`.
4. Every push updates your live site automatically.
