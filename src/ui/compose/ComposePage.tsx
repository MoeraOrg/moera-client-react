import React, { Suspense } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ClientState } from "state/state";
import { getComposePostingId } from "state/compose/selectors";
import { getSetting } from "state/settings/selectors";
import { Loading } from "ui/control";
import { Page } from "ui/page/Page";
import MobileBack from "ui/page/MobileBack";
import DesktopBack from "ui/page/DesktopBack";
import { useHomeNews } from "ui/feed/feeds";
import MainMenuSidebar from "ui/mainmenu/MainMenuSidebar";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";
import { ut } from "util/url";
import "./ComposePage.css";

const PostingCompose = React.lazy(() => import("ui/compose/PostingCompose"));

export default function ComposePage() {
    const postingId = useSelector(getComposePostingId);
    const loadingContent = useSelector((state: ClientState) =>
        state.compose.loadingPosting || state.compose.loadingDraft
    );
    const newsFeedEnabled = useSelector((state: ClientState) =>
        getSetting(state, "posting.feed.news.enabled") as boolean
    );
    const newsHref = useHomeNews();
    const {t} = useTranslation();

    let backNodeName = REL_HOME;
    let backHref = newsHref;
    let backTitle = t("back-news");
    if (postingId != null) {
        backNodeName = REL_CURRENT;
        backHref = ut`/post/${postingId}`;
        backTitle = t("back-post");
    }

    const title = postingId == null ? t("new-post-title") : t("edit-post-title");
    return (
        <Page className="compose-page">
            <div className="page-left-pane">
                <MainMenuSidebar/>
            </div>
            <div className="page-central-pane">
                <MobileBack nodeName={backNodeName} href={backHref} sticky>
                    {title}
                    {loadingContent && <Loading/>}
                </MobileBack>
                <DesktopBack nodeName={backNodeName} href={backHref}>
                    {backTitle}
                    {loadingContent && <Loading/>}
                </DesktopBack>
                <main>
                    <Suspense fallback={<Loading large/>}>
                        <PostingCompose
                            standalone
                            autoFocus
                            maxHeight="max(100vh - 26rem, 10.8em)"
                            feedNames={newsFeedEnabled ? ["timeline", "news"] : ["timeline"]}
                        />
                    </Suspense>
                </main>
            </div>
        </Page>
    );
}
