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

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function notifyCommentEmail(env, comment) {
  if (!env.BREVO_API_KEY) return;
  const senderEmail = env.BREVO_SENDER_EMAIL || "updates@benandjulianna.com";
  const notifyTo = env.COMMENT_NOTIFY_EMAIL || "benandjulianna@gmail.com";
  const postUrl = `https://benandjulianna.com/post.html?slug=${encodeURIComponent(comment.slug)}#comments-section`;

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": env.BREVO_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        sender: { name: "Ben & Julianna Blog", email: senderEmail },
        to: [{ email: notifyTo }],
        subject: `New comment from ${comment.author} on ${comment.slug}`,
        htmlContent: `
          <div style="font-family:Georgia,serif;color:#27221d;max-width:560px;line-height:1.6;">
            <p style="margin:0 0 8px;"><strong>${escapeHtml(comment.author)}</strong> left a comment on <strong>${escapeHtml(comment.slug)}</strong> (ID #${comment.id}):</p>
            <blockquote style="margin:12px 0;padding:8px 14px;border-left:3px solid #9f5b28;color:#5a5046;white-space:pre-wrap;">${escapeHtml(comment.body)}</blockquote>
            <p style="margin:16px 0;">
              <a href="${escapeHtml(postUrl)}" style="display:inline-block;background:#9f5b28;color:#ffffff;text-decoration:none;padding:8px 16px;border-radius:999px;font-family:sans-serif;font-size:14px;">View comment</a>
            </p>
            <p style="font-size:12px;color:#7a6f63;border-top:1px solid #dfd6c6;padding-top:10px;">
              To delete this comment in Cloudflare D1 Console, run:<br>
              <code>DELETE FROM comments WHERE id = ${comment.id};</code>
            </p>
          </div>
        `
      })
    });
  } catch (e) {
    // Don't fail posting a comment if the notification email fails
  }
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

export async function onRequestPost({ request, env, ctx }) {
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

  const comment = {
    id: res.meta?.last_row_id || Date.now(),
    slug,
    author,
    body,
    created_at: createdAt
  };

  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(notifyCommentEmail(env, comment));
  } else {
    await notifyCommentEmail(env, comment);
  }

  return json({ ok: true, comment }, 201);
}
