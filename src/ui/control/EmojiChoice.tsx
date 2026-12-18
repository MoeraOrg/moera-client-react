import React from 'react';
import cx from 'classnames';
import { useTranslation } from 'react-i18next';

import { REACTION_EMOJIS } from "api";
import { Icon, msHelpFilled40 } from "ui/material-symbols";
import Twemoji from "ui/twemoji/Twemoji";
import "./EmojiChoice.css";

export interface EmojiProps {
    emoji: number;
    invisible?: boolean;
    dimmed?: boolean;
}

export type EmojiOnClick = (negative: boolean, emoji: number) => void;

interface Props extends EmojiProps {
    negative: boolean;
    onClick: EmojiOnClick;
}

export function EmojiChoice({negative, emoji, invisible, dimmed, onClick}: Props) {
    const re = !negative ? REACTION_EMOJIS.positive[emoji] : REACTION_EMOJIS.negative[emoji];
    const {t} = useTranslation();

    return (
        <button
            className={cx("choice", {invisible, dimmed, other: emoji === 0})}
            onClick={() => onClick(negative, emoji)}
        >
            {emoji !== 0 ?
                <Twemoji key={emoji} code={emoji} title={re ? t(re.title) : ""}/>
            :
                <span title={t("custom")}><Icon icon={msHelpFilled40} size="40"/></span>
            }
        </button>
    );
}
