/* Links used by the library and the sign-up popup. Change a link here, once. */
window.AISF = {
  // Fill in the Circle community invite. While this is empty, the Community links stay hidden.
  COMMUNITY_URL: '',
  // Optional. When set, the popup's fine print links "privacy" to this page.
  PRIVACY_URL: '',
  // Master switch for the sign-up popup. Lead capture now happens in GoHighLevel (opt-in form page),
  // so this is false: no popup, no storage, no network calls. true brings the popup back
  // (also set GHL_POPUP_ENABLED=true in Vercel, or the API answers 410).
  LEAD_GATE_ENABLED: false,
  // "hard": the sign-up popup cannot be closed. "soft": adds a close button and remembers it for 3 days.
  GATE_MODE: 'hard',
  AUDIT_URL: 'https://audit.aisavvyfounders.com',
  LIBRARY_URL: 'https://resources.aisavvyfounders.com/',
  CONTACT_EMAIL: 'hello@aisavvyfounders.com'
};
