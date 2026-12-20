import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { getHomeOwnerGender } from "state/home/selectors";
import { EmojiChoice, EmojiOnClick, EmojiProps, usePopover } from "ui/control";
import { getReactionEmoji } from "ui/control/reaction-emoji";
import { useParent } from "ui/hook";
import { Icon, msExpandCircleDownFilled40, msExpandCircleUpFilled40 } from "ui/material-symbols";
import "./EmojiSelector.css";

interface Props {
    negative: boolean;
    targetGender?: string | null;
    reactions: EmojiProps[];
    fixedWidth?: boolean;
    autoFocus?: boolean;
    closeOnSelect?: boolean;
    onClick: EmojiOnClick;
    expand?: boolean;
    onExpand?: () => void;
}

export function EmojiSelector({
    negative, targetGender, reactions, fixedWidth, autoFocus, closeOnSelect, onClick, expand, onExpand
}: Props) {
    const ownerGender = useSelector(getHomeOwnerGender);
    const {hide} = useParent();
    const {update: updatePopover} = usePopover();
    const {t} = useTranslation();

    const domRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (autoFocus && domRef.current) {
            domRef.current.focus();
        }
    }, [domRef, autoFocus]);

    useLayoutEffect(() => {
        if (expand != null) {
            updatePopover();
        }
    }, [expand, updatePopover]);

    const onEmojiClick: EmojiOnClick = (negative, emoji) => {
        if (closeOnSelect) {
            hide();
        }
        onClick(negative, emoji);
    };

    return (
        <div className="emoji-selector" tabIndex={-1} style={{width: fixedWidth ? "15rem" : "auto"}} ref={domRef}>
            {reactions.map(({emoji, invisible, dimmed}) =>
                <EmojiChoice
                    key={emoji}
                    negative={negative}
                    emoji={emoji}
                    title={getReactionEmoji({emoji, negative, ownerGender}, targetGender, t)?.title}
                    invisible={invisible}
                    dimmed={dimmed}
                    onClick={onEmojiClick}
                />
            )}
            {expand != null && onExpand != null &&
                <>
                    {Array(4 - reactions.length % 5).fill(0).map((_, i) =>
                        <EmojiChoice
                            key={i}
                            negative={negative}
                            emoji={0}
                            invisible
                            onClick={() => {}}
                        />
                    )}
                    <button className="choice expand" onClick={() => onExpand()} title={expand ? t("less") : t("more")}>
                        <Icon icon={expand ? msExpandCircleUpFilled40 : msExpandCircleDownFilled40} size="40"/>
                    </button>
                </>
            }
        </div>
    );
}
