/**
 * Site configuration — edit this single file to personalize your blog & YouTube links.
 * After saving, refresh the site (or push to GitHub / re-upload to Cloudflare Pages).
 */
window.SITE_CONFIG = {
  // Basic site details
  siteName: "Ben & Julianna",
  tagline: "Yes, we're still alive. No, we don't have long-term plans :)",
  author: "Ben & Julianna",
  footerNote: "Still alive somewhere on the road.",

  // Cozy cabin / amber accent color (change to any CSS hex color)
  accentColor: "#c98349",

  // Featured photos (stored in assets/images/)
  heroPhoto: "assets/images/about-cave.jpg",
  heroPhotoAlt: "Ben and Julianna hiking by a rocky bluff",
  aboutPhoto: "assets/images/hero-outdoors.jpg",
  aboutPhotoAlt: "Ben and Julianna smiling on an autumn hike in the woods",

  // Email signup form action URL for the Follow Along tab (e.g. Buttondown or Formspree).
  // Leave empty until you connect a service — the form will show a friendly note instead of erroring.
  emailFormAction: "",

  // Optional comments via Cusdis (free, no login required for family & friends).
  // Paste your App ID from https://cusdis.com to turn comments on automatically.
  comments: {
    cusdisAppId: "",
    cusdisHost: "https://cusdis.com"
  },

  // YouTube channel links
  youtube: {
    channelName: "Julianna & Ben",
    handle: "@juliannaandben8770",
    channelUrl: "https://www.youtube.com/@juliannaandben8770",
    subscribeUrl: "https://www.youtube.com/@juliannaandben8770?sub_confirmation=1"
  },

  // Social links — leave any URL empty to hide it automatically
  social: {
    youtube: "https://www.youtube.com/@juliannaandben8770",
    email: "" // e.g. "mailto:hello@yourdomain.com"
  },

  // Public site URL (used for RSS links once deployed)
  siteUrl: "",

  // Number of full posts loaded per batch in the Updates infinite scroll
  feedBatchSize: 3,

  // Top navigation tabs
  nav: [
    { label: "Updates", href: "index.html" },
    { label: "Current Plan", href: "plan.html" },
    { label: "FAQ", href: "faq.html" },
    { label: "About", href: "about.html" },
    { label: "Follow Along", href: "follow.html" }
  ]
};
