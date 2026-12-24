import React from 'react';
import { useTranslation } from 'react-i18next';

import { SavedFeedName } from "state/feeds/saved-feeds";
import { useIsTinyScreen } from "ui/hook";
import { UnderlinedTabs } from "ui/control";
import { Page } from "ui/page/Page";
import BackBox from "ui/page/BackBox";
import BackBoxInner from "ui/page/BackBoxInner";
import MobileBack from "ui/page/MobileBack";
import MainMenuSidebar from "ui/mainmenu/MainMenuSidebar";
import BottomMenu from "ui/mainmenu/BottomMenu";
import FeedPage from "ui/feed/FeedPage";
import { getFeedTitle, useHomeNews } from "ui/feed/feeds";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";
import "./SavedPage.css";

interface Props {
    feedName: SavedFeedName;
}

export default function SavedPage({feedName}: Props) {
    const newsHref = useHomeNews();
    const tinyScreen = useIsTinyScreen();
    const {t} = useTranslation();

    return (
        <>
            <Page className="saved-page tabbed-page">
                <div className="page-left-pane">
                    <MainMenuSidebar/>
                </div>
                <main className="page-central-pane">
                    <MobileBack nodeName={REL_HOME} href={newsHref} sticky>
                        {t("saved")}
                    </MobileBack>
                    <BackBox shadowMargin={tinyScreen ? 0 : undefined}>
                        <BackBoxInner>
                            <UnderlinedTabs<SavedFeedName> value={feedName} tabs={[
                                {
                                    value: "favorites",
                                    title: getFeedTitle("favorites", t),
                                    href: "/favorites"
                                },
                                {
                                    value: "read-later",
                                    title: getFeedTitle("read-later", t),
                                    href: "/read-later"
                                }
                            ]}/>
                        </BackBoxInner>
                    </BackBox>
                    <FeedPage key={feedName} nodeName={REL_CURRENT} feedName={feedName} visible/>
                </main>
            </Page>
            <BottomMenu/>
        </>
    );
};
