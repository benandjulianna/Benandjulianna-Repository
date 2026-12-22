/**
 * Cloudflare Pages Function: /api/subscribe
 * Adds a visitor's email directly to your Brevo contact list.
 * Set BREVO_API_KEY (Secret) and BREVO_LIST_ID (Variable) in Cloudflare Pages -> Settings -> Variables.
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

export async function onRequestPost({ request, env }) {
  if (!env.BREVO_API_KEY || !env.BREVO_LIST_ID) {
    const missing = [];
    if (!env.BREVO_API_KEY) missing.push("BREVO_API_KEY");
    if (!env.BREVO_LIST_ID) missing.push("BREVO_LIST_ID");
    return json(
      { error: `Email signups are missing runtime setting: ${missing.join(", ")}.` },
      503
    );
  }

  let payload;
  try {
    payload = await request.json();
  } catch (e) {
    return json({ error: "Invalid request." }, 400);
  }

  const email = String(payload.email || "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Please enter a valid email address." }, 400);
  }

  const listId = Number(env.BREVO_LIST_ID);
  const res = await fetch("https://api.brevo.com/v3/contacts", {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      email,
      listIds: [listId],
      updateEnabled: true
    })
  });

  if (res.ok || res.status === 201 || res.status === 204) {
    return json({ ok: true });
  }

  const err = await res.json().catch(() => ({}));
  if (err.code === "duplicate_parameter") {
    return json({ ok: true });
  }

  return json(
    {
      error: `Brevo error (${res.status}): ${err.message || err.code || "Could not sign you up right now."}`
    },
    502
  );
}
