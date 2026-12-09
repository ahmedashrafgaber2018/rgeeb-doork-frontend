export const env = {
  /** Doork service host (dev: https://doork.dev.rgeeb.com). Never hardcode prod; set via env. */
  doorkApiUrl: (process.env.NEXT_PUBLIC_DOORK_API_URL || "https://doork.dev.rgeeb.com").replace(/\/+$/, ""),
  /** Main backend host used for login & session verification (Doork has no /login or /me, §1.5). */
  authApiUrl: (process.env.NEXT_PUBLIC_AUTH_API_URL || "").replace(/\/+$/, ""),
  appUrl: (process.env.NEXT_PUBLIC_APP_URL || "https://doork.rgeeb.com").replace(/\/+$/, ""),
  hubUrl: (process.env.NEXT_PUBLIC_HUB_URL || "https://hub.rgeeb.com").replace(/\/+$/, ""),
} as const;
