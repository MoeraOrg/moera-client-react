import { TFunction } from 'i18next';

import { REACTION_EMOJIS, ReactionInfo } from "api";
import { tGender } from "i18n";

export function getReactionEmoji(
    {emoji, negative, ownerGender}: Pick<ReactionInfo, "emoji" | "negative" | "ownerGender">,
    targetGender: string | null | undefined,
    t: TFunction
) {
    if (emoji == null) {
        return null;
    }

    const reaction = negative ? REACTION_EMOJIS.negative[emoji] : REACTION_EMOJIS.positive[emoji];
    return reaction ? {
        title: t(reaction.title, {gender: tGender(ownerGender), targetGender: tGender(targetGender)}),
        color: reaction.color
    } : null;
}
