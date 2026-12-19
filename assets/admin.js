(function () {
  "use strict";

  const CFG = window.SITE_CONFIG || {};
  const { escapeHtml, extractYouTubeId, slugify, estimateReadTime, parseFrontmatter, renderMarkdown } =
    window.BlogMD;

  const els = {
    list: document.getElementById("manifest-list"),
    count: document.getElementById("manifest-count"),
    title: document.getElementById("f-title"),
    slug: document.getElementById("f-slug"),
    date: document.getElementById("f-date"),
    youtube: document.getElementById("f-youtube"),
    ytStatus: document.getElementById("yt-status"),
    excerpt: document.getElementById("f-excerpt"),
    tags: document.getElementById("f-tags"),
    cover: document.getElementById("f-cover"),
    featured: document.getElementById("f-featured"),
    body: document.getElementById("f-body"),
    preview: document.getElementById("live-preview"),
    toast: document.getElementById("admin-toast"),
    btnNew: document.getElementById("btn-new"),
    btnSave: document.getElementById("btn-save-manifest"),
    btnDownloadMd: document.getElementById("btn-download-md"),
    btnCopyMd: document.getElementById("btn-copy-md"),
    btnDelete: document.getElementById("btn-delete-post"),
    btnDownloadJson: document.getElementById("btn-download-json"),
    btnDownloadRss: document.getElementById("btn-download-rss")
  };

  let manifest = [];
  let selectedSlug = null;
  let slugEditedManually = false;

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      if (els.toast.textContent === msg) els.toast.textContent = "";
    }, 3500);
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function getFormData() {
    const title = els.title.value.trim();
    const date = els.date.value || todayIso();
    const slug = slugify(els.slug.value.trim() || title || "new-post");
    const youtubeId = extractYouTubeId(els.youtube.value);
    const excerpt = els.excerpt.value.trim();
    const tags = els.tags.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const cover = els.cover.value.trim();
    const featured = els.featured.checked;
    const body = els.body.value;
    const readTime = estimateReadTime(body);
    return { title, date, slug, file: `${slug}.md`, youtubeId, excerpt, tags, cover, featured, readTime, body };
  }

  function buildMarkdown(post) {
    const tagsStr = post.tags.map((t) => `"${t.replace(/"/g, '\\"')}"`).join(", ");
    const lines = [
      "---",
      `title: "${post.title.replace(/"/g, '\\"')}"`,
      `date: "${post.date}"`,
      `excerpt: "${post.excerpt.replace(/"/g, '\\"')}"`,
      `tags: [${tagsStr}]`,
      `youtubeId: "${post.youtubeId}"`,
      `cover: "${post.cover.replace(/"/g, '\\"')}"`,
      `featured: ${post.featured ? "true" : "false"}`,
      "---",
      "",
      post.body.trim(),
      ""
    ];
    return lines.join("\n");
  }

  function updatePreview() {
    const ytId = extractYouTubeId(els.youtube.value);
    if (els.youtube.value.trim()) {
      if (ytId) {
        els.ytStatus.textContent = `Detected YouTube ID: ${ytId}`;
        els.ytStatus.classList.add("ok");
      } else {
        els.ytStatus.textContent = "Could not detect an 11-character YouTube video ID from that input.";
        els.ytStatus.classList.remove("ok");
      }
    } else {
      els.ytStatus.textContent = "Paste a watch URL, youtu.be link, Shorts link, or 11-char video ID.";
      els.ytStatus.classList.remove("ok");
    }

    const head = els.title.value.trim() ? `<h1>${escapeHtml(els.title.value.trim())}</h1>` : "";
    const vid = ytId
      ? window.BlogMD.renderYouTubeEmbedHtml(ytId, els.title.value.trim() || "Video preview")
      : "";
    els.preview.innerHTML = head + vid + renderMarkdown(els.body.value || "*Start typing Markdown above to preview your post…*");
  }

  function renderManifestList() {
    const sorted = manifest.slice().sort((a, b) => {
      const cmp = String(b.date || "").localeCompare(String(a.date || ""));
      if (cmp !== 0) return cmp;
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
    els.count.textContent = String(sorted.length);
    if (!sorted.length) {
      els.list.innerHTML = `<p style="font-size:0.84rem;color:var(--text-soft);margin:0;">No posts yet.</p>`;
      return;
    }
    els.list.innerHTML = sorted
      .map(
        (p) => `
      <button type="button" class="manifest-item${p.slug === selectedSlug ? " active" : ""}" data-slug="${escapeHtml(p.slug)}">
        <strong>${escapeHtml(p.title || p.slug)}</strong>
        <span>${escapeHtml(p.date || "")}${p.youtubeId ? " · Video" : ""}</span>
      </button>`
      )
      .join("");
  }

  function clearForm() {
    selectedSlug = null;
    slugEditedManually = false;
    els.title.value = "";
    els.slug.value = "";
    els.date.value = todayIso();
    els.youtube.value = "";
    els.excerpt.value = "";
    els.tags.value = "";
    els.cover.value = "";
    els.featured.checked = false;
    els.body.value = "";
    els.btnDelete.hidden = true;
    renderManifestList();
    updatePreview();
  }

  async function selectPost(slug) {
    const meta = manifest.find((p) => p.slug === slug);
    if (!meta) return;
    selectedSlug = slug;
    slugEditedManually = true;
    els.title.value = meta.title || "";
    els.slug.value = meta.slug || "";
    els.date.value = meta.date || todayIso();
    els.youtube.value = meta.youtubeId || "";
    els.excerpt.value = meta.excerpt || "";
    els.tags.value = Array.isArray(meta.tags) ? meta.tags.join(", ") : "";
    els.cover.value = meta.cover || "";
    els.featured.checked = Boolean(meta.featured);
    els.btnDelete.hidden = false;

    try {
      const res = await fetch(`posts/${encodeURIComponent(meta.file || `${slug}.md`)}`, { cache: "no-store" });
      if (res.ok) {
        const parsed = parseFrontmatter(await res.text());
        els.body.value = parsed.content;
      } else {
        els.body.value = "";
      }
    } catch (e) {
      els.body.value = "";
    }

    renderManifestList();
    updatePreview();
  }

  function saveToManifest() {
    const post = getFormData();
    if (!post.title) {
      showToast("Please enter a post title first.");
      els.title.focus();
      return null;
    }

    const entry = {
      slug: post.slug,
      file: post.file,
      title: post.title,
      date: post.date,
      excerpt: post.excerpt,
      tags: post.tags,
      youtubeId: post.youtubeId,
      cover: post.cover,
      featured: post.featured,
      readTime: post.readTime
    };

    const existingIdx = manifest.findIndex((p) => p.slug === selectedSlug || p.slug === post.slug);
    if (existingIdx >= 0) {
      manifest[existingIdx] = entry;
      showToast(`Updated "${post.title}" in manifest. Download both files to save!`);
    } else {
      manifest.unshift(entry);
      showToast(`Added "${post.title}" to manifest. Download both files to save!`);
    }
    manifest.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    selectedSlug = post.slug;
    els.slug.value = post.slug;
    els.btnDelete.hidden = false;
    renderManifestList();
    return post;
  }

  function generateRss() {
    const base = (CFG.siteUrl || "https://example.com").replace(/\/+$/, "");
    const xmlEsc = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const items = manifest
      .slice()
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
      .map((p) => {
        const link = `${base}/post.html?slug=${encodeURIComponent(p.slug)}`;
        const pub = p.date ? new Date(p.date + "T12:00:00Z").toUTCString() : new Date().toUTCString();
        return `    <item>
      <title>${xmlEsc(p.title)}</title>
      <link>${xmlEsc(link)}</link>
      <guid>${xmlEsc(link)}</guid>
      <pubDate>${pub}</pubDate>
      <description>${xmlEsc(p.excerpt)}</description>
    </item>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xmlEsc(CFG.siteName || "My Blog")}</title>
    <link>${xmlEsc(base)}/</link>
    <description>${xmlEsc(CFG.tagline || "")}</description>
${items}
  </channel>
</rss>
`;
  }

  // Events
  els.title.addEventListener("input", () => {
    if (!slugEditedManually) {
      els.slug.value = slugify(els.title.value);
    }
    updatePreview();
  });

  els.slug.addEventListener("input", () => {
    slugEditedManually = els.slug.value.trim().length > 0;
  });

  [els.youtube, els.body].forEach((el) => el.addEventListener("input", updatePreview));

  els.list.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".manifest-item");
    if (btn) selectPost(btn.dataset.slug);
  });

  els.btnNew.addEventListener("click", clearForm);
  els.btnSave.addEventListener("click", saveToManifest);

  els.btnDownloadMd.addEventListener("click", () => {
    const post = saveToManifest();
    if (!post) return;
    downloadFile(post.file, buildMarkdown(post), "text/markdown;charset=utf-8");
    showToast(`Downloaded ${post.file} — drop it in posts/ and download posts.json too!`);
  });

  els.btnCopyMd.addEventListener("click", async () => {
    const post = getFormData();
    try {
      await navigator.clipboard.writeText(buildMarkdown(post));
      showToast("Copied Markdown with frontmatter to clipboard.");
    } catch (e) {
      showToast("Clipboard copy failed.");
    }
  });

  els.btnDelete.addEventListener("click", () => {
    if (!selectedSlug) return;
    manifest = manifest.filter((p) => p.slug !== selectedSlug);
    clearForm();
    showToast("Removed from manifest. Download posts.json to save the change.");
  });

  els.btnDownloadJson.addEventListener("click", () => {
    downloadFile("posts.json", JSON.stringify(manifest, null, 2) + "\n", "application/json;charset=utf-8");
    showToast("Downloaded posts.json — replace posts/posts.json.");
  });

  els.btnDownloadRss.addEventListener("click", () => {
    downloadFile("rss.xml", generateRss(), "application/rss+xml;charset=utf-8");
    showToast("Downloaded rss.xml — replace rss.xml in site root.");
  });

  // Formatting toolbar buttons
  document.querySelectorAll(".toolbar-btns button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const snippet = btn.dataset.insert || "";
      const ta = els.body;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const before = ta.value.slice(0, start);
      const after = ta.value.slice(end);
      ta.value = before + snippet + after;
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + snippet.length;
      updatePreview();
    });
  });

  // Init
  els.date.value = todayIso();
  updatePreview();

  fetch("posts/posts.json", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : []))
    .then((data) => {
      manifest = Array.isArray(data) ? data : [];
      renderManifestList();
    })
    .catch(() => {
      manifest = [];
      renderManifestList();
    });
})();
