export type Page =
    "timeline"
    | "profile"
    | "detailedposting"
    | "compose"
    | "settings"
    | "news"
    | "favorites"
    | "read-later"
    | "people"
    | "complaints"
    | "removal"
    | "grant"
    | "search"
    | "explore"
    | "activepeople"
    | "instants"
    | "connect"
    | "signup"
    | "mnemonic"
    | "recommendation-languages"
    | "start-reading"
    | "email-verified"
    | "verify-email"
    | "trending"
    | "discussions";

export const GLOBAL_PAGES: Page[] = [
    "removal", "grant", "connect", "signup", "mnemonic", "recommendation-languages", "start-reading",
    "email-verified", "verify-email"
];
