import React, { MouseEventHandler } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { getHomeOwnerGender } from "state/home/selectors";
import { EmojiButton } from "ui/control";
import { getReactionEmoji } from "ui/control/reaction-emoji";
import { MaterialSymbol } from "ui/material-symbols";

interface Props {
    icon?: MaterialSymbol;
    emoji?: number | null;
    negative?: boolean;
    targetGender?: string | null;
    caption?: string;
    className?: string;
    invisible?: boolean;
    onReactionAdd: MouseEventHandler<HTMLButtonElement>;
    onReactionDelete: MouseEventHandler<HTMLButtonElement>;
    ref?: React.Ref<HTMLButtonElement>;
}

export function ReactionEmojiButton(
    {icon, emoji, negative, targetGender, caption, className, invisible, onReactionAdd, onReactionDelete, ref}: Props
) {
    const ownerGender = useSelector(getHomeOwnerGender);
    const {t} = useTranslation();

    if (emoji == null) {
        return <EmojiButton icon={icon} caption={caption} className={className} invisible={invisible} ref={ref}
                            onClick={onReactionAdd}/>;
    } else {
        const re = getReactionEmoji({emoji, negative, ownerGender}, targetGender, t);
        return <EmojiButton emoji={emoji} caption={re?.title ?? caption} color={re?.color}
                            className={className} ref={ref} onClick={onReactionDelete}/>;
    }
}
