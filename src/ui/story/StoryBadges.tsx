import React from 'react';
import { useTranslation } from 'react-i18next';

import { ReadLaterInfo } from "api";
import { Icon, msKeepFilled16 } from "ui/material-symbols";
import ReadLaterBadge from "ui/story/ReadLaterBadge";
import "./StoryBadges.css";

interface Props {
    pinned?: boolean | null;
    recommended?: boolean | null;
    readLater?: ReadLaterInfo | null;
}

export default function StoryBadges({pinned, recommended, readLater}: Props) {
    const {t} = useTranslation();

    if (!pinned && !recommended && readLater == null) {
        return null;
    }

    return (
        <div className="badges-line">
            {pinned &&
                <span className="pinned badge bg-secondary">
                    <Icon icon={msKeepFilled16} size={12}/> {t("pinned-post")}
                </span>
            }
            {recommended &&
                <span className="recommended badge bg-success">
                    {t("recommended-post")}
                </span>
            }
            {readLater != null && <ReadLaterBadge readLater={readLater}/>}
        </div>
    );
}
