/**
 * Sends email notifications for new posts via Brevo API with rolling daily batching.
 * Free-tier friendly: sends at most DAILY_LIMIT (default 290) emails per UTC day,
 * remembers progress in data/email-queue.json, and sends remaining batches on subsequent days.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const POSTS_JSON = path.join(ROOT, "posts", "posts.json");
const DATA_DIR = path.join(ROOT, "data");
const STATE_FILE = path.join(DATA_DIR, "email-queue.json");

const API_KEY = process.env.BREVO_API_KEY || "";
const LIST_ID = Number(process.env.BREVO_LIST_ID || 0);
const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL || "";
const SENDER_NAME = process.env.BREVO_SENDER_NAME || "Ben & Julianna";
const SITE_URL = (process.env.SITE_URL || "https://benandjulianna.com").replace(/\/+$/, "");
const DAILY_LIMIT = Math.min(300, Math.max(1, Number(process.env.BREVO_DAILY_LIMIT || 250)));

if (!API_KEY || !LIST_ID || !SENDER_EMAIL) {
  console.log("Brevo env vars not fully configured (BREVO_API_KEY, BREVO_LIST_ID, BREVO_SENDER_EMAIL). Skipping notifications.");
  process.exit(0);
}

function loadState() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STATE_FILE)) {
    // On first run, mark all existing posts as already notified so old Christmas cards don't spam everyone.
    const existing = JSON.parse(fs.readFileSync(POSTS_JSON, "utf8")).map((p) => p.slug);
    const initial = { notifiedSlugs: existing, queue: [], sentTodayDate: "", sentTodayCount: 0 };
    fs.writeFileSync(STATE_FILE, JSON.stringify(initial, null, 2) + "\n", "utf8");
    return initial;
  }
  return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n", "utf8");
}

function esc(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function fetchListContacts() {
  const emails = [];
  let offset = 0;
  const pageSize = 500;
  while (true) {
    const res = await fetch(
      `https://api.brevo.com/v3/contacts/lists/${LIST_ID}/contacts?limit=${pageSize}&offset=${offset}`,
      {
        headers: {
          "api-key": API_KEY,
          Accept: "application/json"
        }
      }
    );
    if (!res.ok) throw new Error(`Failed to fetch Brevo contacts: ${res.status}`);
    const data = await res.json();
    const batch = (data.contacts || [])
      .filter((c) => !c.emailBlacklisted)
      .map((c) => c.email)
      .filter(Boolean);
    emails.push(...batch);
    if ((data.contacts || []).length < pageSize) break;
    offset += pageSize;
  }
  return emails;
}

async function sendEmail(toEmail, post) {
  const postUrl = `${SITE_URL}/post.html?slug=${encodeURIComponent(post.slug)}`;
  const isVideo = Boolean(post.youtubeId);
  const subject = isVideo
    ? `New video from Ben & Julianna: ${post.title}`
    : `New update from Ben & Julianna: ${post.title}`;

  const htmlContent = `
    <div style="font-family:Georgia,serif;color:#27221d;max-width:560px;margin:0 auto;line-height:1.65;">
      <p style="font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#9f5b28;margin:0 0 8px;">Ben &amp; Julianna</p>
      <h2 style="margin:0 0 12px;font-weight:500;">${esc(post.title)}</h2>
      ${post.excerpt ? `<p style="margin:0 0 18px;color:#5a5046;">${esc(post.excerpt)}</p>` : ""}
      <p style="margin:0 0 24px;">
        <a href="${esc(postUrl)}" style="display:inline-block;background:#9f5b28;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:999px;font-family:sans-serif;font-weight:600;font-size:14px;">
          ${isVideo ? "Watch &amp; read the update" : "Read the full update"}
        </a>
      </p>
      <p style="font-size:12px;color:#7a6f63;border-top:1px solid #dfd6c6;padding-top:12px;">
        Yes, we're still alive. No, we don't have long-term plans :)<br>
        <a href="${esc(SITE_URL)}" style="color:#9f5b28;">${esc(SITE_URL)}</a>
      </p>
    </div>
  `;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      sender: { name: SENDER_NAME, email: SENDER_EMAIL },
      to: [{ email: toEmail }],
      subject,
      htmlContent
    })
  });

  if (!res.ok) {
    if (res.status === 402 || res.status === 429) {
      return { quotaExceeded: true };
    }
    const body = await res.text().catch(() => "");
    throw new Error(`Brevo send failed (${res.status}) for ${toEmail}: ${body}`);
  }
  return { quotaExceeded: false };
}

async function main() {
  const posts = JSON.parse(fs.readFileSync(POSTS_JSON, "utf8"));
  const state = loadState();
  const today = new Date().toISOString().slice(0, 10);

  if (state.sentTodayDate !== today) {
    state.sentTodayDate = today;
    state.sentTodayCount = 0;
  }

  // Enqueue any newly published posts not yet tracked
  const known = new Set([...(state.notifiedSlugs || []), ...(state.queue || []).map((q) => q.slug)]);
  const newPosts = posts.filter((p) => !known.has(p.slug));
  for (const p of newPosts) {
    state.queue.push({
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt || "",
      youtubeId: p.youtubeId || "",
      offset: 0
    });
    console.log(`Queued email notification for: ${p.slug}`);
  }

  if (!state.queue.length) {
    saveState(state);
    console.log("No pending email notifications.");
    return;
  }

  let remainingToday = Math.max(0, DAILY_LIMIT - state.sentTodayCount);
  if (remainingToday === 0) {
    saveState(state);
    console.log(`Daily Brevo limit (${DAILY_LIMIT}) reached for ${today}. Will resume tomorrow.`);
    return;
  }

  const contacts = await fetchListContacts();
  console.log(`Found ${contacts.length} active subscriber(s). Remaining quota today: ${remainingToday}.`);

  if (contacts.length === 0) {
    for (const item of state.queue) state.notifiedSlugs.push(item.slug);
    state.queue = [];
    saveState(state);
    console.log("No subscribers yet; marked queued post(s) done.");
    return;
  }

  while (state.queue.length && remainingToday > 0) {
    const job = state.queue[0];
    const recipients = contacts.slice(job.offset, job.offset + remainingToday);

    if (!recipients.length) {
      state.notifiedSlugs.push(job.slug);
      state.queue.shift();
      continue;
    }

    let hitQuota = false;
    for (const email of recipients) {
      const result = await sendEmail(email, job);
      if (result.quotaExceeded) {
        console.log(`Brevo daily quota reached at ${job.offset}/${contacts.length} for ${job.slug}. Pausing until tomorrow.`);
        hitQuota = true;
        break;
      }
      job.offset++;
      state.sentTodayCount++;
      remainingToday--;
    }

    if (hitQuota) {
      remainingToday = 0;
      break;
    }

    if (job.offset >= contacts.length) {
      console.log(`Finished notifying all ${contacts.length} subscriber(s) for: ${job.slug}`);
      state.notifiedSlugs.push(job.slug);
      state.queue.shift();
    } else {
      console.log(`Sent batch up to ${job.offset}/${contacts.length} for ${job.slug}. Will continue tomorrow.`);
    }
  }

  saveState(state);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
