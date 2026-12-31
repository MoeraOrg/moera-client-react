import React from 'react';
import { useSelector } from 'react-redux';
import { Trans, useTranslation } from 'react-i18next';
import { fromUnixTime } from 'date-fns';

import { ReadLaterInfo } from "api";
import { tDistanceToNow } from "i18n/time";
import { ClientState } from "state/state";
import { Icon, msSchedule } from "ui/material-symbols";
import Jump from "ui/navigation/Jump";
import { REL_HOME } from "util/rel-node-name";
import { ut } from "util/url";
import "./ReadLaterBadge.css";

interface Props {
    readLater: ReadLaterInfo;
}

export default function ReadLaterBadge({readLater}: Props) {
    useSelector((state: ClientState) => state.pulse.pulse);
    const {t, i18n} = useTranslation();

    const when = tDistanceToNow(fromUnixTime(readLater.savedAt), t, {mode: "long-ago", language: i18n.language});
    if (readLater.moment != null) {
        return (
            <Jump className="read-later badge" nodeName={REL_HOME} href={ut`/read-later?before=${readLater.moment}`}>
                <Icon icon={msSchedule} size={14}/>{" "}{t("you-saved-post-for-later", {when})}
            </Jump>
        );
    } else {
        return (
            <span className="read-later badge">
                <Icon icon={msSchedule} size={14}/>{" "}
                <Trans i18nKey="you-saved-post-for-later-final" values={{when}} components={{b: <b/>}}/>
            </span>
        );
    }
}
