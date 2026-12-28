import React, { Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { tTitle } from "i18n";
import { SavedFeedName } from "state/feeds/saved-feeds";
import { Icon, msAdd } from "ui/material-symbols";
import { useIsTinyScreen } from "ui/hook";
import { Button, Loading, UnderlinedTabs } from "ui/control";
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

const PostingCompose = React.lazy(() => import("ui/compose/PostingCompose"));

interface Props {
    feedName: SavedFeedName;
}

export default function SavedPage({feedName}: Props) {
    const [composeOpen, setComposeOpen] = useState(false);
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
                    {!composeOpen ?
                        <div className="composer-placeholder">
                            <Button variant="primary" onClick={() => setComposeOpen(true)}>
                                <Icon icon={msAdd} size="1.5em"/>
                                &nbsp;&nbsp;{tTitle(t("write-note"))}
                            </Button>
                        </div>
                    :
                        <Suspense fallback={<div className="composer-placeholder"><Loading/></div>}>
                            <PostingCompose feedNames={[feedName]} viewPrincipal="private"
                                            hideInfo hideAdvancedOptions/>
                        </Suspense>
                    }
                    <FeedPage key={feedName} nodeName={REL_CURRENT} feedName={feedName} visible/>
                </main>
            </Page>
            <BottomMenu/>
        </>
    );
};
