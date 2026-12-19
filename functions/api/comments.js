/**
 * Cloudflare Pages Function: /api/comments
 * Zero-login comments backed by Cloudflare D1 (bound as COMMENTS_DB).
 */
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function cleanText(val, maxLen) {
  return String(val || "").replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

export async function onRequestGet({ request, env }) {
  if (!env.COMMENTS_DB) {
    return json({ configured: false, comments: [] }, 200);
  }
  const url = new URL(request.url);
  const slug = cleanText(url.searchParams.get("slug"), 120);
  if (!slug) {
    return json({ error: "Missing slug" }, 400);
  }

  const { results } = await env.COMMENTS_DB.prepare(
    "SELECT id, slug, author, body, created_at FROM comments WHERE slug = ? ORDER BY id ASC LIMIT 200"
  )
    .bind(slug)
    .all();

  return json({ configured: true, comments: results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!env.COMMENTS_DB) {
    return json({ error: "Comments database (COMMENTS_DB) is not bound yet." }, 503);
  }

  let payload;
  try {
    payload = await request.json();
  } catch (e) {
    return json({ error: "Invalid JSON body" }, 400);
  }

  // Silent honeypot anti-spam trap (hidden input bots fill out)
  if (payload.website && String(payload.website).trim() !== "") {
    return json({ ok: true });
  }

  const slug = cleanText(payload.slug, 120);
  const author = cleanText(payload.author, 60);
  const body = cleanText(payload.body, 2000);

  if (!slug || !/^[a-zA-Z0-9_-]+$/.test(slug)) {
    return json({ error: "Invalid post slug." }, 400);
  }
  if (!author) {
    return json({ error: "Please enter your name." }, 400);
  }
  if (!body) {
    return json({ error: "Please write a comment." }, 400);
  }

  const createdAt = new Date().toISOString();
  const res = await env.COMMENTS_DB.prepare(
    "INSERT INTO comments (slug, author, body, created_at) VALUES (?, ?, ?, ?)"
  )
    .bind(slug, author, body, createdAt)
    .run();

  return json(
    {
      ok: true,
      comment: {
        id: res.meta?.last_row_id || Date.now(),
        slug,
        author,
        body,
        created_at: createdAt
      }
    },
    201
  );
}
