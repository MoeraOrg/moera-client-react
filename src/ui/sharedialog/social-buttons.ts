import { createSelector } from 'reselect';

import { ClientState } from "state/state";
import { getSetting } from "state/settings/selectors";

export const SOCIAL_BUTTONS = [
    "email", "facebook", "telegram", "x", "reddit", "linkedin", "bluesky", "threads", "gab", "vk", "livejournal",
    "whatsapp", "viber"
] as const;

export type SocialButtonType = typeof SOCIAL_BUTTONS[number];
type SocialButtonUsage = Partial<Record<SocialButtonType, number>>;

export const getSocialButtonUsage = createSelector(
    (state: ClientState) => getSetting(state, "share.social-buttons.usage"),
    (value): SocialButtonUsage => {
        const {twitter, ...usage} = (value ?? {}) as SocialButtonUsage & {twitter?: number};
        if (twitter != null) {
            usage.x = (usage.x ?? 0) + twitter;
        }
        return usage;
    }
);

export const getSocialButtons = createSelector(
    getSocialButtonUsage,
    usage => SOCIAL_BUTTONS.toSorted((a, b) => (usage[b] ?? 0) - (usage[a] ?? 0))
);
