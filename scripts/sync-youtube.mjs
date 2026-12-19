/**
 * Syncs new videos from YouTube's public RSS feed into posts/*.md
 * and rebuilds posts/posts.json + rss.xml.
 * Zero external dependencies — runs on Node 18+ (including GitHub Actions).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const POSTS_DIR = path.join(ROOT, "posts");
const HANDLE_URL = process.env.YOUTUBE_HANDLE_URL || "https://www.youtube.com/@juliannaandben8770";
const SITE_URL = (process.env.SITE_URL || "https://example.com").replace(/\/+$/, "");
const SITE_TITLE = process.env.SITE_TITLE || "Ben & Julianna";
const SITE_DESC =
  process.env.SITE_DESC || "Yes, we are still alive, no, we don't have long-term plans!";

function slugify(text) {
  return (
    String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "video-update"
  );
}

function decodeXml(str) {
  return String(str || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeYaml(str) {
  return String(str || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ");
}

async function resolveChannelId() {
  if (process.env.YOUTUBE_CHANNEL_ID) return process.env.YOUTUBE_CHANNEL_ID.trim();
  const res = await fetch(HANDLE_URL, {
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (!res.ok) throw new Error(`Failed to fetch channel page: ${res.status}`);
  const html = await res.text();
  const m =
    html.match(/"externalId":"(UC[a-zA-Z0-9_-]+)"/) ||
    html.match(/channel_id=(UC[a-zA-Z0-9_-]+)/) ||
    html.match(/"channelId":"(UC[a-zA-Z0-9_-]+)"/);
  if (!m) throw new Error("Could not detect YouTube channel ID. Set YOUTUBE_CHANNEL_ID secret/env.");
  return m[1];
}

function parseFrontmatter(raw) {
  const text = raw.replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) return { data: {}, content: text };
  const end = text.indexOf("\n---\n", 4);
  if (end === -1) return { data: {}, content: text };
  const data = {};
  for (const line of text.slice(4, end).split("\n")) {
    const idx = line.indexOf(":");
    if (idx < 1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (val === "true" || val === "false") data[key] = val === "true";
    else if (val.startsWith("[") && val.endsWith("]")) {
      data[key] = val
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    } else {
      data[key] = val.replace(/^["']|["']$/g, "");
    }
  }
  return { data, content: text.slice(end + 5).trim() };
}

function getExistingVideoIds() {
  const ids = new Set();
  for (const file of fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith(".md"))) {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
    const { data } = parseFrontmatter(raw);
    if (data.youtubeId) ids.add(data.youtubeId.trim());
  }
  return ids;
}

function rebuildIndex() {
  const posts = [];
  for (const file of fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith(".md"))) {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
    const { data, content } = parseFrontmatter(raw);
    const slug = file.replace(/\.md$/i, "");
    const words = content
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[#>*_`[\]()-]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    posts.push({
      slug,
      file,
      title: data.title || slug,
      date: data.date || new Date().toISOString().slice(0, 10),
      excerpt: data.excerpt || "",
      tags: Array.isArray(data.tags) ? data.tags : [],
      youtubeId: data.youtubeId || "",
      cover: data.cover || "",
      featured: Boolean(data.featured),
      readTime: `${Math.max(1, Math.round(words / 220))} min read`
    });
  }

  posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  fs.writeFileSync(path.join(POSTS_DIR, "posts.json"), JSON.stringify(posts, null, 2) + "\n", "utf8");

  const itemsXml = posts
    .map((p) => {
      const link = `${SITE_URL}/post.html?slug=${encodeURIComponent(p.slug)}`;
      const pub = new Date(`${p.date}T12:00:00Z`).toUTCString();
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid>${escapeXml(link)}</guid>
      <pubDate>${pub}</pubDate>
      <description>${escapeXml(p.excerpt)}</description>
    </item>`;
    })
    .join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${SITE_URL}/</link>
    <description>${escapeXml(SITE_DESC)}</description>
${itemsXml}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(ROOT, "rss.xml"), rss, "utf8");
  console.log(`Rebuilt posts.json & rss.xml (${posts.length} posts).`);
}

async function syncYouTube() {
  const existingIds = getExistingVideoIds();
  const channelId = await resolveChannelId();
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
  console.log(`Checking YouTube feed: ${feedUrl}`);

  const res = await fetch(feedUrl);
  if (!res.ok) throw new Error(`Feed fetch failed: ${res.status}`);
  const xml = await res.text();

  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  let added = 0;

  for (const entry of entries) {
    const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
    const pubMatch = entry.match(/<published>([^<]+)<\/published>/);
    const descMatch = entry.match(/<media:description>([\s\S]*?)<\/media:description>/);

    if (!idMatch || !titleMatch) continue;
    const videoId = idMatch[1].trim();
    if (existingIds.has(videoId)) continue;

    const title = decodeXml(titleMatch[1].trim());
    const date = (pubMatch ? pubMatch[1] : new Date().toISOString()).slice(0, 10);
    const description = descMatch ? decodeXml(descMatch[1]).trim() : "";
    const excerpt = description.split(/\r?\n/).find((l) => l.trim())?.slice(0, 160) || "";

    let slug = `${date}-${slugify(title)}`;
    let targetPath = path.join(POSTS_DIR, `${slug}.md`);
    if (fs.existsSync(targetPath)) {
      slug = `${slug}-${videoId.slice(0, 4).toLowerCase()}`;
      targetPath = path.join(POSTS_DIR, `${slug}.md`);
    }

    const md = `---
title: "${escapeYaml(title)}"
date: "${date}"
excerpt: "${escapeYaml(excerpt)}"
tags: []
youtubeId: "${videoId}"
cover: ""
featured: false
---

${description}
`;
    fs.writeFileSync(targetPath, md, "utf8");
    existingIds.add(videoId);
    added++;
    console.log(`Added new YouTube post: ${slug}.md`);
  }

  console.log(`Added ${added} new video(s).`);
}

if (process.argv.includes("--sync")) {
  await syncYouTube();
}
rebuildIndex();
