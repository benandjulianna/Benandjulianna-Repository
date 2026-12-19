(function () {
  "use strict";

  const CFG = window.SITE_CONFIG || {};
  const YT = CFG.youtube || {};
  const { escapeHtml, sanitizeUrl, extractYouTubeId, parseFrontmatter, renderMarkdown, estimateReadTime } =
    window.BlogMD;

  // Cozy mountain / pine-tree mark (no initials!)
  const BRAND_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m3 18 5.5-9 3.5 5.5 2.5-3.5L21 18H3Z"/><circle cx="17.5" cy="6.5" r="1.5"/></svg>';

  const YT_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" class="icon"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg>';

  const SUN_ICON =
    '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  const MOON_ICON =
    '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';

  const MENU_ICON =
    '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function applyAccentColor() {
    if (CFG.accentColor) {
      document.documentElement.style.setProperty("--accent", CFG.accentColor);
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return "";
    const parts = String(dateStr).split("-");
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
      }
    }
    return dateStr;
  }

  function getCurrentFilename() {
    const path = window.location.pathname || "";
    const file = path.split("/").pop() || "index.html";
    if (!file || file === "/") return "index.html";
    return file.includes(".") ? file.toLowerCase() : `${file.toLowerCase()}.html`;
  }

  function renderHeader() {
    const header = document.getElementById("site-header");
    if (!header) return;

    const currentFile = getCurrentFilename();
    const activeTarget = currentFile === "post.html" ? "index.html" : currentFile;

    const nav = (CFG.nav || [])
      .map((item) => {
        const href = String(item.href || "").toLowerCase();
        const isActive = href === activeTarget;
        const external = /^https?:\/\//i.test(item.href) ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a href="${escapeHtml(item.href)}"${isActive ? ' class="active"' : ""}${external}>${escapeHtml(item.label)}</a>`;
      })
      .join("");

    const isLight = document.documentElement.dataset.theme === "light";

    header.innerHTML = `
      <div class="container header-inner">
        <a class="brand" href="index.html">
          <span class="brand-mark">${BRAND_ICON}</span>
          <span>${escapeHtml(CFG.siteName || "Ben & Julianna")}</span>
        </a>
        <div class="nav-wrap">
          <nav id="main-nav" class="nav-links" aria-label="Primary">${nav}</nav>
          <div class="header-actions">
            <button id="theme-toggle" class="icon-btn" type="button" aria-label="Toggle color theme" title="Toggle theme">
              ${isLight ? MOON_ICON : SUN_ICON}
            </button>
            <button id="menu-toggle" class="icon-btn menu-toggle" type="button" aria-label="Open menu">
              ${MENU_ICON}
            </button>
          </div>
        </div>
      </div>
    `;

    const themeBtn = document.getElementById("theme-toggle");
    themeBtn.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme-v2", next); } catch (e) {}
      themeBtn.innerHTML = next === "light" ? MOON_ICON : SUN_ICON;
    });

    const menuBtn = document.getElementById("menu-toggle");
    const mainNav = document.getElementById("main-nav");
    menuBtn.addEventListener("click", () => {
      mainNav.classList.toggle("open");
    });
  }

  function renderFooter() {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    const year = new Date().getFullYear();
    const ytUrl = sanitizeUrl(YT.channelUrl || "#");
    footer.innerHTML = `
      <div class="container footer-inner">
        <div>
          <strong>${escapeHtml(CFG.siteName || "Ben & Julianna")}</strong> &copy; ${year}.
          <span>${escapeHtml(CFG.footerNote || "")}</span>
        </div>
        <div class="footer-links">
          <a href="${escapeHtml(ytUrl)}" target="_blank" rel="noopener noreferrer">YouTube</a>
          <a href="follow.html">Follow Along</a>
          <a href="rss.xml">RSS</a>
          <a href="admin.html">Post Studio</a>
        </div>
      </div>
    `;
  }

  function bindYouTubeFacades(root) {
    (root || document).addEventListener("click", (ev) => {
      const btn = ev.target.closest(".yt-facade");
      if (!btn) return;
      const frame = btn.closest(".yt-frame");
      if (!frame) return;
      const id = extractYouTubeId(frame.dataset.ytId);
      if (!id) return;
      const title = escapeHtml(frame.dataset.ytTitle || "YouTube video");
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(
        id
      )}?autoplay=1&rel=0" title="${title}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    });
  }

  async function loadPosts() {
    const res = await fetch("posts/posts.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load posts/posts.json");
    const list = await res.json();
    return Array.isArray(list)
      ? list.slice().sort((a, b) => {
          const cmp = String(b.date || "").localeCompare(String(a.date || ""));
          if (cmp !== 0) return cmp;
          return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
        })
      : [];
  }

  const postTextCache = new Map();

  async function fetchPostContent(meta) {
    const file = meta.file || `${meta.slug}.md`;
    if (postTextCache.has(file)) return postTextCache.get(file);
    const res = await fetch(`posts/${encodeURIComponent(file)}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Could not load ${file}`);
    const parsed = parseFrontmatter(await res.text());
    postTextCache.set(file, parsed);
    return parsed;
  }

  function buildMediaHtml(fm) {
    const ytId = extractYouTubeId(fm.youtubeId || "");
    if (ytId) {
      return `
        <div class="feed-entry-media">
          <div class="yt-frame" data-yt-id="${escapeHtml(ytId)}" data-yt-title="${escapeHtml(fm.title || "Video")}">
            <button type="button" class="yt-facade" aria-label="Play ${escapeHtml(fm.title || "Video")}">
              <img src="https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg" alt="${escapeHtml(fm.title || "Video")}" loading="lazy">
              <span class="yt-play-btn" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>
              </span>
            </button>
          </div>
        </div>`;
    }
    if (fm.cover) {
      return `<div class="feed-entry-media"><img class="article-cover" src="${escapeHtml(sanitizeUrl(fm.cover))}" alt="${escapeHtml(fm.title || "")}" loading="lazy"></div>`;
    }
    return "";
  }

  function renderFeedEntry(meta, parsed) {
    const fm = Object.assign({}, meta, parsed.data);
    const readTime = fm.readTime || estimateReadTime(parsed.content);

    const article = document.createElement("article");
    article.className = "feed-entry";
    article.innerHTML = `
      <div class="feed-entry-inner">
        <div class="feed-entry-head">
          <div class="feed-entry-meta">
            <time datetime="${escapeHtml(fm.date || "")}">${escapeHtml(formatDate(fm.date))}</time>
            <span>·</span>
            <span>${escapeHtml(readTime)}</span>
          </div>
          <a class="permalink" href="post.html?slug=${encodeURIComponent(meta.slug)}#comments-section">Comments &amp; link ↗</a>
        </div>
        <h3 class="feed-entry-title">
          <a href="post.html?slug=${encodeURIComponent(meta.slug)}">${escapeHtml(fm.title || meta.slug)}</a>
        </h3>
        ${buildMediaHtml(fm)}
        <div class="prose">${renderMarkdown(parsed.content)}</div>
      </div>
    `;
    return article;
  }

  async function initHome() {
    document.title = `${CFG.siteName || "Ben & Julianna"} — Updates`;
    const heroPhoto = document.getElementById("hero-photo");
    if (heroPhoto && CFG.heroPhoto) {
      heroPhoto.src = sanitizeUrl(CFG.heroPhoto);
      heroPhoto.alt = CFG.heroPhotoAlt || "Ben and Julianna";
    }
    const ytBtn = document.getElementById("hero-yt-btn");
    if (ytBtn) ytBtn.href = sanitizeUrl(YT.channelUrl || "#");

    const stream = document.getElementById("feed-stream");
    const countEl = document.getElementById("post-count");
    const searchInput = document.getElementById("search-input");
    const statusEl = document.getElementById("feed-status");
    const loadMoreBtn = document.getElementById("load-more-btn");
    const sentinel = document.getElementById("feed-sentinel");

    let allPosts = [];
    try {
      allPosts = await loadPosts();
    } catch (e) {
      stream.innerHTML = `<div class="empty-state"><strong>Could not load updates.</strong><br>Run <code>powershell -ExecutionPolicy Bypass -File .\\preview.ps1</code> (or view on Cloudflare Pages).</div>`;
      return;
    }

    const batchSize = Number(CFG.feedBatchSize) || 3;
    let query = "";
    let filtered = [];
    let renderedCount = 0;
    let isLoadingBatch = false;
    let renderGeneration = 0;

    function applyFilter() {
      const q = query.trim().toLowerCase();
      filtered = allPosts.filter((p) => {
        if (!q) return true;
        const haystack = [p.title, p.excerpt].join(" ").toLowerCase();
        return haystack.includes(q);
      });

      countEl.textContent = `${filtered.length} ${filtered.length === 1 ? "update" : "updates"}`;

      renderGeneration++;
      renderedCount = 0;
      isLoadingBatch = false;
      stream.innerHTML = "";

      if (!filtered.length) {
        stream.innerHTML = `<div class="empty-state">No updates match that search.</div>`;
        statusEl.textContent = "";
        loadMoreBtn.hidden = true;
        return;
      }

      loadNextBatch();
    }

    async function loadNextBatch() {
      if (isLoadingBatch || renderedCount >= filtered.length) return;
      isLoadingBatch = true;
      const myGen = renderGeneration;
      const slice = filtered.slice(renderedCount, renderedCount + batchSize);
      statusEl.textContent = "Loading updates…";
      loadMoreBtn.hidden = true;

      for (const meta of slice) {
        if (myGen !== renderGeneration) {
          isLoadingBatch = false;
          return;
        }
        try {
          const parsed = await fetchPostContent(meta);
          if (myGen !== renderGeneration) {
            isLoadingBatch = false;
            return;
          }
          stream.appendChild(renderFeedEntry(meta, parsed));
        } catch (e) {
          const errCard = document.createElement("article");
          errCard.className = "feed-entry";
          errCard.innerHTML = `<div class="feed-entry-inner"><p>Could not load <code>${escapeHtml(meta.file || meta.slug)}</code>.</p></div>`;
          stream.appendChild(errCard);
        }
        renderedCount++;
      }

      isLoadingBatch = false;
      if (renderedCount >= filtered.length) {
        statusEl.textContent =
          filtered.length > 0 ? "You're all caught up — that's everything we've posted so far." : "";
        loadMoreBtn.hidden = true;
      } else {
        statusEl.textContent = "";
        loadMoreBtn.hidden = false;
      }
    }

    searchInput.addEventListener("input", () => {
      query = searchInput.value;
      applyFilter();
    });

    loadMoreBtn.addEventListener("click", loadNextBatch);

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            loadNextBatch();
          }
        },
        { rootMargin: "320px 0px" }
      );
      observer.observe(sentinel);
    }

    applyFilter();
  }

  async function initPost() {
    const container = document.getElementById("article-container");
    const cta = document.getElementById("post-cta");
    const nav = document.getElementById("post-nav");
    const params = new URLSearchParams(window.location.search);
    const slug = params.get("slug");

    if (!slug) {
      container.innerHTML = `<div class="empty-state">No update specified. <a href="index.html">Back to Updates</a>.</div>`;
      return;
    }

    let posts = [];
    try {
      posts = await loadPosts();
    } catch (e) {
      container.innerHTML = `<div class="empty-state">Could not load updates manifest.</div>`;
      return;
    }

    const idx = posts.findIndex((p) => p.slug === slug);
    const meta = idx >= 0 ? posts[idx] : { slug, file: `${slug}.md` };

    try {
      const parsed = await fetchPostContent(meta);
      const fm = Object.assign({}, meta, parsed.data);

      document.title = `${fm.title || slug} — ${CFG.siteName || "Ben & Julianna"}`;
      const descMeta = document.querySelector('meta[name="description"]');
      if (descMeta && fm.excerpt) descMeta.setAttribute("content", fm.excerpt);

      const ytId = extractYouTubeId(fm.youtubeId || "");
      const readTime = fm.readTime || estimateReadTime(parsed.content);

      const ytWatchBtn = ytId
        ? `<a class="btn btn-primary btn-sm" href="https://www.youtube.com/watch?v=${encodeURIComponent(ytId)}" target="_blank" rel="noopener noreferrer">${YT_ICON}<span>Watch on YouTube</span></a>`
        : "";

      container.innerHTML = `
        <header class="article-header">
          <div class="article-meta">
            <span>${escapeHtml(formatDate(fm.date))}</span>
            <span>·</span>
            <span>${escapeHtml(readTime)}</span>
          </div>
          <h1 class="article-title">${escapeHtml(fm.title || slug)}</h1>
          ${fm.excerpt ? `<p class="article-excerpt">${escapeHtml(fm.excerpt)}</p>` : ""}
          <div class="article-actions">
            ${ytWatchBtn}
            <button id="copy-link-btn" class="btn btn-ghost btn-sm" type="button">Copy link</button>
          </div>
        </header>
        ${buildMediaHtml(fm)}
        <div class="prose">${renderMarkdown(parsed.content)}</div>
      `;

      const copyBtn = document.getElementById("copy-link-btn");
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          copyBtn.textContent = "Copied!";
          setTimeout(() => (copyBtn.textContent = "Copy link"), 1800);
        } catch (e) {
          copyBtn.textContent = "Copy failed";
        }
      });

      const commentsEl = document.getElementById("comments-section");
      if (commentsEl) {
        initComments(commentsEl, meta.slug);
      }

      cta.hidden = false;
      cta.innerHTML = `
        <div>
          <h3>Want a heads-up when we post next?</h3>
          <p>Head over to Follow Along to sign up for email updates or subscribe on YouTube.</p>
        </div>
        <a class="btn btn-primary" href="follow.html">Follow Along</a>
      `;

      if (idx >= 0) {
        const newer = idx > 0 ? posts[idx - 1] : null;
        const older = idx < posts.length - 1 ? posts[idx + 1] : null;
        nav.innerHTML = `
          ${newer ? `<a href="post.html?slug=${encodeURIComponent(newer.slug)}"><span class="nav-dir">← Newer</span><span class="nav-title">${escapeHtml(newer.title)}</span></a>` : "<span></span>"}
          ${older ? `<a class="next" href="post.html?slug=${encodeURIComponent(older.slug)}"><span class="nav-dir">Older →</span><span class="nav-title">${escapeHtml(older.title)}</span></a>` : ""}
        `;
      }
    } catch (e) {
      container.innerHTML = `<div class="empty-state"><strong>Update not found.</strong><br><a href="index.html">Back to Updates</a>.</div>`;
    }
  }

  function formatCommentDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function renderCommentItem(c) {
    const div = document.createElement("div");
    div.className = "comment-item";
    div.innerHTML = `
      <div class="comment-meta">
        <span class="comment-author">${escapeHtml(c.author || "Friend")}</span>
        <span class="comment-date">${escapeHtml(formatCommentDate(c.created_at))}</span>
      </div>
      <p class="comment-body">${escapeHtml(c.body || "")}</p>
    `;
    return div;
  }

  async function initComments(commentsEl, slug) {
    commentsEl.hidden = false;
    commentsEl.innerHTML = `
      <h3>Comments</h3>
      <div id="comments-list" class="comments-list"></div>
      <form id="comment-form" class="comment-form">
        <input id="comment-author" type="text" name="author" placeholder="Your name" maxlength="60" required aria-label="Your name">
        <textarea id="comment-body" name="body" placeholder="Leave a note for Ben & Julianna…" maxlength="2000" required aria-label="Comment"></textarea>
        <input class="comment-honeypot" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn btn-primary" type="submit">Post Comment</button>
        <p id="comment-status" class="form-status" style="text-align:center;" role="status" aria-live="polite"></p>
      </form>
    `;

    const listEl = document.getElementById("comments-list");
    const form = document.getElementById("comment-form");
    const status = document.getElementById("comment-status");

    try {
      const res = await fetch(`/api/comments?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
      if (!res.ok) throw new Error("offline");
      const data = await res.json();
      if (data.configured === false) {
        listEl.innerHTML = `<p class="comments-note">Comments will go live once the Cloudflare database (<code>COMMENTS_DB</code>) is connected.</p>`;
      } else if (!data.comments || !data.comments.length) {
        listEl.innerHTML = `<p class="comments-note">No comments yet — say hi!</p>`;
      } else {
        data.comments.forEach((c) => listEl.appendChild(renderCommentItem(c)));
      }
    } catch (e) {
      listEl.innerHTML = `<p class="comments-note">Comments are active once deployed on Cloudflare Pages.</p>`;
    }

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const author = document.getElementById("comment-author").value.trim();
      const body = document.getElementById("comment-body").value.trim();
      const website = form.querySelector('input[name="website"]').value;
      if (!author || !body) {
        status.textContent = "Please enter both your name and a comment.";
        return;
      }

      status.textContent = "Posting…";
      try {
        const res = await fetch("/api/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, author, body, website })
        });
        const data = await res.json();
        if (!res.ok) {
          status.textContent = data.error || "Could not post comment right now.";
          return;
        }
        const emptyNote = listEl.querySelector(".comments-note");
        if (emptyNote) emptyNote.remove();
        if (data.comment) listEl.appendChild(renderCommentItem(data.comment));
        form.reset();
        status.textContent = "Posted! Thanks for leaving a note.";
      } catch (e) {
        status.textContent = "Comments work once deployed on Cloudflare Pages.";
      }
    });
  }

  function initAbout() {
    document.title = `About — ${CFG.siteName || "Ben & Julianna"}`;
    const photo = document.getElementById("about-photo");
    if (photo && CFG.aboutPhoto) {
      photo.src = sanitizeUrl(CFG.aboutPhoto);
      photo.alt = CFG.aboutPhotoAlt || "Ben and Julianna";
    }
    const row = document.getElementById("about-social");
    if (!row) return;

    const labels = {
      youtube: "YouTube Channel",
      email: "Email Us"
    };

    row.innerHTML = Object.entries(CFG.social || {})
      .filter(([, url]) => Boolean(url && String(url).trim()))
      .map(([key, url]) => {
        const cls = key === "youtube" ? "btn btn-primary btn-sm" : "btn btn-ghost btn-sm";
        const safe = sanitizeUrl(url);
        const external = /^https?:\/\//i.test(safe) ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a class="${cls}" href="${escapeHtml(safe)}"${external}>${key === "youtube" ? YT_ICON : ""}<span>${escapeHtml(labels[key] || key)}</span></a>`;
      })
      .join("");
  }

  function initFollow() {
    document.title = `Follow Along — ${CFG.siteName || "Ben & Julianna"}`;
    const ytSub = document.getElementById("follow-yt-sub");
    const ytVisit = document.getElementById("follow-yt-visit");
    if (ytSub) ytSub.href = sanitizeUrl(YT.subscribeUrl || YT.channelUrl || "#");
    if (ytVisit) ytVisit.href = sanitizeUrl(YT.channelUrl || "#");

    const form = document.getElementById("email-notify-form");
    const status = document.getElementById("email-form-status");
    const emailInput = document.getElementById("notify-email-input");

    if (form && CFG.emailFormAction && String(CFG.emailFormAction).trim()) {
      form.action = sanitizeUrl(CFG.emailFormAction);
    }

    if (form) {
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const email = (emailInput.value || "").trim();
        if (!email) {
          status.textContent = "Please enter an email address.";
          return;
        }

        status.textContent = "Signing you up…";
        const action = String(CFG.emailFormAction || "").trim();

        // Option 1: External form action URL (if configured in site-config.js)
        if (action) {
          try {
            const res = await fetch(action, {
              method: "POST",
              body: new FormData(form),
              headers: { Accept: "application/json" }
            });
            if (res.ok) {
              status.textContent = "You're on the list! Thanks for following along.";
              form.reset();
            } else {
              status.textContent = "Something went wrong — please try again in a minute.";
            }
          } catch (e) {
            status.textContent = "Could not submit right now. Please try again later.";
          }
          return;
        }

        // Option 2: Built-in Cloudflare Pages Function (/api/subscribe -> Brevo)
        try {
          const res = await fetch("/api/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok) {
            status.textContent = "You're on the list! Thanks for following along.";
            form.reset();
          } else {
            status.textContent =
              data.error || "Email signups will go live once Brevo is connected on Cloudflare.";
          }
        } catch (e) {
          status.textContent = "Email signups work once deployed on Cloudflare Pages.";
        }
      });
    }

    const copyRssBtn = document.getElementById("copy-rss-btn");
    if (copyRssBtn) {
      copyRssBtn.addEventListener("click", async () => {
        const rssUrl = new URL("rss.xml", window.location.href).href;
        try {
          await navigator.clipboard.writeText(rssUrl);
          copyRssBtn.textContent = "RSS link copied!";
          setTimeout(() => { copyRssBtn.textContent = "Copy RSS link"; }, 1800);
        } catch (e) {
          copyRssBtn.textContent = rssUrl;
        }
      });
    }
  }

  applyAccentColor();
  const page = document.body.dataset.page || "";
  renderHeader();
  renderFooter();
  bindYouTubeFacades(document);

  if (page === "home") initHome();
  else if (page === "post") initPost();
  else if (page === "about") initAbout();
  else if (page === "follow") initFollow();
})();
