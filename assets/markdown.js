/**
 * Lightweight, zero-dependency Markdown & Frontmatter parser + helpers.
 * Safe by default: all raw HTML is escaped before formatting.
 */
(function (global) {
  "use strict";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeUrl(raw) {
    const url = String(raw || "").trim();
    if (!url) return "#";
    if (
      url.startsWith("http://") ||
      url.startsWith("https://") ||
      url.startsWith("mailto:") ||
      url.startsWith("#") ||
      url.startsWith("/") ||
      url.startsWith("./") ||
      url.startsWith("../") ||
      !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)
    ) {
      return url;
    }
    return "#";
  }

  function extractYouTubeId(input) {
    if (!input) return "";
    const trimmed = String(input).trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

    try {
      const url = new URL(trimmed.startsWith("http") ? trimmed : "https://" + trimmed);
      const host = url.hostname.replace(/^www\./, "").toLowerCase();
      if (host === "youtu.be") {
        const seg = url.pathname.split("/").filter(Boolean)[0] || "";
        return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : "";
      }
      if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
        const v = url.searchParams.get("v");
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        const parts = url.pathname.split("/").filter(Boolean);
        if (["embed", "shorts", "live", "v"].includes(parts[0]) && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || "")) {
          return parts[1];
        }
      }
    } catch (e) {
      return "";
    }
    return "";
  }

  function slugify(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || "untitled-post";
  }

  function estimateReadTime(text) {
    const words = String(text || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[#>*_`[\]()-]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 220));
    return `${mins} min read`;
  }

  function parseFrontmatter(raw) {
    const text = String(raw || "").replace(/\r\n/g, "\n");
    if (!text.startsWith("---\n")) {
      return { data: {}, content: text };
    }
    const end = text.indexOf("\n---\n", 4);
    if (end === -1) {
      return { data: {}, content: text };
    }
    const fmBlock = text.slice(4, end);
    const content = text.slice(end + 5).replace(/^\n+/, "");
    const data = {};

    fmBlock.split("\n").forEach((line) => {
      const idx = line.indexOf(":");
      if (idx === -1) return;
      const key = line.slice(0, idx).trim();
      let val = line.slice(idx + 1).trim();
      if (!key) return;

      if (val.startsWith("[") && val.endsWith("]")) {
        data[key] = val
          .slice(1, -1)
          .split(",")
          .map((s) => s.trim().replace(/^["']|["']$/g, ""))
          .filter(Boolean);
      } else if (val === "true" || val === "false") {
        data[key] = val === "true";
      } else {
        val = val.replace(/^["']|["']$/g, "");
        if (key === "tags") {
          data[key] = val
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        } else {
          data[key] = val;
        }
      }
    });

    return { data, content };
  }

  function parseInline(text) {
    const codeTokens = [];
    let out = String(text || "").replace(/`([^`]+)`/g, (_, code) => {
      const token = `\u0000CODE${codeTokens.length}\u0000`;
      codeTokens.push(`<code>${escapeHtml(code)}</code>`);
      return token;
    });

    out = escapeHtml(out);

    // Images: ![alt](url)
    out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, url, title) => {
      const safe = escapeHtml(sanitizeUrl(url));
      const t = title ? ` title="${title}"` : "";
      return `<img src="${safe}" alt="${alt}"${t} loading="lazy">`;
    });

    // Links: [text](url)
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safe = escapeHtml(sanitizeUrl(url));
      const external = /^https?:\/\//i.test(safe) ? ` target="_blank" rel="noopener noreferrer"` : "";
      return `<a href="${safe}"${external}>${label}</a>`;
    });

    // Bold, Italic, Strikethrough
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
    out = out.replace(/(^|[^_])_([^_]+)_(?!_)/g, "$1<em>$2</em>");

    // Restore inline code
    out = out.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeTokens[Number(i)] || "");
    return out;
  }

  function renderYouTubeEmbedHtml(videoId, title) {
    const safeId = escapeHtml(videoId);
    const safeTitle = escapeHtml(title || "YouTube video");
    return (
      `<div class="yt-frame" data-yt-id="${safeId}" data-yt-title="${safeTitle}">` +
      `<button type="button" class="yt-facade" aria-label="Play ${safeTitle}">` +
      `<img src="https://i.ytimg.com/vi/${safeId}/hqdefault.jpg" alt="${safeTitle}" loading="lazy">` +
      `<span class="yt-play-btn" aria-hidden="true">` +
      `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>` +
      `</span>` +
      `</button></div>`
    );
  }

  function renderMarkdown(markdown) {
    const src = String(markdown || "").replace(/\r\n/g, "\n");
    const codeBlocks = [];
    const prepared = src.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const token = `\u0000PRE${codeBlocks.length}\u0000`;
      const langAttr = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      codeBlocks.push(`<pre><code${langAttr}>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`);
      return `\n${token}\n`;
    });

    const lines = prepared.split("\n");
    const html = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced code block token
      const preMatch = trimmed.match(/^\u0000PRE(\d+)\u0000$/);
      if (preMatch) {
        html.push(codeBlocks[Number(preMatch[1])] || "");
        i++;
        continue;
      }

      // Inline YouTube shorthand: @[youtube](id_or_url)
      const ytShort = trimmed.match(/^@\[youtube\]\(([^)]+)\)$/i);
      if (ytShort) {
        const id = extractYouTubeId(ytShort[1]);
        if (id) {
          html.push(renderYouTubeEmbedHtml(id, "Embedded YouTube video"));
          i++;
          continue;
        }
      }

      // Horizontal rule
      if (/^([-*_])\1{2,}$/.test(trimmed.replace(/\s+/g, ""))) {
        html.push("<hr>");
        i++;
        continue;
      }

      // Heading
      const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        const level = heading[1].length;
        html.push(`<h${level}>${parseInline(heading[2])}</h${level}>`);
        i++;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(trimmed)) {
        const quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        html.push(`<blockquote><p>${quoteLines.map(parseInline).join("<br>")}</p></blockquote>`);
        continue;
      }

      // Table (header + separator row)
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(lines[i + 1].trim())
      ) {
        const parseRow = (row) =>
          row
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((cell) => cell.trim());

        const headers = parseRow(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes("|")) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th>${parseInline(h)}</th>`).join("")}</tr></thead>`;
        const tbody = `<tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${parseInline(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody>`;
        html.push(`<table>${thead}${tbody}</table>`);
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          const rawItem = lines[i].trim().replace(/^[-*+]\s+/, "");
          const task = rawItem.match(/^\[( |x|X)\]\s+(.*)$/);
          if (task) {
            const checked = task[1].toLowerCase() === "x" ? " checked" : "";
            items.push(`<li class="task-item"><input type="checkbox" disabled${checked}><span>${parseInline(task[2])}</span></li>`);
          } else {
            items.push(`<li>${parseInline(rawItem)}</li>`);
          }
          i++;
        }
        html.push(`<ul>${items.join("")}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${parseInline(lines[i].trim().replace(/^\d+\.\s+/, ""))}</li>`);
          i++;
        }
        html.push(`<ol>${items.join("")}</ol>`);
        continue;
      }

      // Standalone YouTube URL line auto-embeds
      if (/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\/\S+$/i.test(trimmed)) {
        const id = extractYouTubeId(trimmed);
        if (id) {
          html.push(renderYouTubeEmbedHtml(id, "Embedded YouTube video"));
          i++;
          continue;
        }
      }

      // Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !/^(#{1,6}\s|>|[-*+]\s|\d+\.\s|\u0000PRE|@\[youtube\]|https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/\S+$|([-*_])\1{2,}$)/i.test(
          lines[i].trim()
        )
      ) {
        pLines.push(lines[i].trim());
        i++;
      }
      if (pLines.length) {
        html.push(`<p>${parseInline(pLines.join(" "))}</p>`);
      } else {
        i++;
      }
    }

    return html.join("\n");
  }

  global.BlogMD = {
    escapeHtml,
    sanitizeUrl,
    extractYouTubeId,
    slugify,
    estimateReadTime,
    parseFrontmatter,
    renderMarkdown,
    renderYouTubeEmbedHtml
  };
})(window);
