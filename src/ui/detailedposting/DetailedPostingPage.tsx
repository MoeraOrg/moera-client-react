import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { SHERIFF_GOOGLE_PLAY_TIMELINE } from "sheriffs";
import { tTitle } from "i18n";
import { PostingInfo } from "api";
import { ClientState } from "state/state";
import { getOwnerFullName, getOwnerName, isAtHomeNode, isGooglePlayHiding } from "state/node/selectors";
import { isConnectedToHome } from "state/home/selectors";
import { detailedPostingLoad } from "state/detailedposting/actions";
import { getDetailedPosting, isDetailedPostingBeingDeleted } from "state/detailedposting/selectors";
import { getMinimalPostingStory, isPostingSheriffProhibited } from "state/postings/selectors";
import { useDispatcher, useIsTinyScreen } from "ui/hook";
import { Button, Loading, OnlyDesktop } from "ui/control";
import { MinimalStoryInfo } from "ui/types";
import { useHomeNews } from "ui/feed/feeds";
import MainMenuSidebar from "ui/mainmenu/MainMenuSidebar";
import BottomMenu from "ui/mainmenu/BottomMenu";
import { Page } from "ui/page/Page";
import BackBox from "ui/page/BackBox";
import BackBoxInner from "ui/page/BackBoxInner";
import DesktopBack from "ui/page/DesktopBack";
import MobileBack from "ui/page/MobileBack";
import { ReactComponent as GooglePlayProhibited } from "ui/page/GooglePlayProhibited.isvg";
import ExploreBox from "ui/explore/ExploreBox";
import { usePostingVisited } from "ui/posting/posting-visited";
import DetailedPosting from "ui/detailedposting/DetailedPosting";
import { ReactComponent as NotFound } from "ui/detailedposting/NotFound.isvg";
import { REL_CURRENT, REL_HOME, RelNodeName } from "util/rel-node-name";
import { formatFullName } from "util/names";
import "./DetailedPostingPage.css";

function getBackFeedAndStory(
    atHome: boolean,
    nodeName: string | null,
    nodeFullName: string | null,
    posting: PostingInfo | null,
    t: TFunction,
    newsHref: string
): {
    feedName: string | null,
    story: MinimalStoryInfo | null,
    backNodeName: RelNodeName | string,
    backHref: string,
    backTitle: string
} {
    const feeds = atHome ? ["timeline", "news", "explore", "favorites", "read-later"] : ["timeline"];
    for (const feedName of feeds) {
        const story = getMinimalPostingStory(posting, feedName);
        if (story == null) {
            continue;
        }
        const backTitle = feedName === "timeline"
            ? (atHome ? t("back-your-posts") : t("back-posts", {name: formatFullName(nodeName, nodeFullName)}))
            : t(`back-${feedName}`);
        return {
            feedName,
            story,
            backNodeName: feedName === "timeline" ? REL_CURRENT : REL_HOME,
            backHref: `/${feedName}?before=${story.moment}`,
            backTitle
        };
    }
    return {feedName: null, story: null, backNodeName: REL_HOME, backHref: newsHref, backTitle: t("back-news")};
}

export default function DetailedPostingPage() {
    const connectedToHome = useSelector(isConnectedToHome);
    const atHome = useSelector(isAtHomeNode);
    const nodeName = useSelector(getOwnerName);
    const nodeFullName = useSelector(getOwnerFullName);
    const loading = useSelector((state: ClientState) => state.detailedPosting.loading);
    const deleting = useSelector(isDetailedPostingBeingDeleted);
    const posting = useSelector(getDetailedPosting);
    const googlePlayHiding = useSelector(isGooglePlayHiding);
    const newsHref = useHomeNews();
    const tinyScreen = useIsTinyScreen();
    const dispatch = useDispatcher();
    const {t} = useTranslation();

    usePostingVisited(REL_CURRENT, posting);
    const {feedName, story, backNodeName, backHref, backTitle} = useMemo(
        () => getBackFeedAndStory(atHome, nodeName, nodeFullName, posting, t, newsHref),
        [atHome, newsHref, nodeFullName, nodeName, posting, t]
    );
    const googlePlayProhibited = posting != null && googlePlayHiding
        && isPostingSheriffProhibited(posting, SHERIFF_GOOGLE_PLAY_TIMELINE);
    const postingReady = posting != null && posting.parentMedia == null && !googlePlayProhibited;

    const onTryAgain = () => dispatch(detailedPostingLoad());

    return (
        <Page className="detailed-posting-page">
            <div className="page-left-pane">
                <MainMenuSidebar/>
            </div>
            <div className="page-central-pane">
                <BackBox shadowMargin={tinyScreen ? 0 : undefined}>
                    <BackBoxInner>
                        <DesktopBack nodeName={backNodeName} href={backHref}>
                            {backTitle}
                        </DesktopBack>
                        <MobileBack nodeName={backNodeName} href={backHref}>
                            {t("posting")}
                        </MobileBack>
                    </BackBoxInner>
                </BackBox>
                {postingReady &&
                    <DetailedPosting posting={posting} feedName={feedName} story={story} deleting={deleting}/>
                }
                {!postingReady && loading &&
                    <main className="posting">
                        <Loading/>
                    </main>
                }
                {!postingReady && !loading &&
                    <main className="posting-not-found">
                        {googlePlayProhibited ?
                            <>
                                <GooglePlayProhibited/>
                                <div className="caption">{tTitle(t("not-accessible"))}</div>
                                <div className="instructions">{t("content-not-accessible-android")}</div>
                            </>
                        :
                            <>
                                <NotFound/>
                                <div className="caption">{tTitle(t("posting-not-found"))}</div>
                                <div className="instructions">
                                    {t("posting-not-found-or-displayed")}
                                </div>
                                <Button variant="primary" onClick={onTryAgain}>{tTitle(t("try-again"))}</Button>
                            </>
                        }
                    </main>
                }
            </div>
            {!connectedToHome &&
                <OnlyDesktop>
                    <div className="page-right-pane">
                        <ExploreBox/>
                    </div>
                </OnlyDesktop>
            }
            <BottomMenu/>
        </Page>
    );
}
