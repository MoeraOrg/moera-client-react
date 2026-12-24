import React, { Suspense, useEffect } from 'react';
import { useSelector } from 'react-redux';

import { SHERIFF_GOOGLE_PLAY_TIMELINE } from "sheriffs";
import { ClientState } from "state/state";
import { isDetailedPostingPositioned } from "state/detailedposting/selectors";
import { isGooglePlayHiding } from "state/node/selectors";
import { isFeedGeneralReady, isFeedSheriff, isFeedSheriffMarked } from "state/feeds/selectors";
import { isSavedFeed } from "state/feeds/saved-feeds";
import { Loading } from "ui/control";
import GooglePlayProhibitedPage from "ui/page/GooglePlayProhibitedPage";
import TimelinePage from "ui/feed/TimelinePage";
import ProfilePage from "ui/profile/ProfilePage";
import DetailedPostingPage from "ui/detailedposting/DetailedPostingPage";
import NewsPage from "ui/feed/NewsPage";
import SavedPage from "ui/feed/SavedPage";
import SearchPage from "ui/search/SearchPage";
import ExplorePage from "ui/explore/ExplorePage";
import ActivePeoplePage from "ui/explore/ActivePeoplePage";
import TrendingPage from "ui/explore/TrendingPage";
import DiscussionsPage from "ui/explore/DiscussionsPage";
import { REL_CURRENT } from "util/rel-node-name";

const ComposePage = React.lazy(() => import("ui/compose/ComposePage"));
const SettingsPage = React.lazy(() => import("ui/settings/SettingsPage"));
const PeoplePage = React.lazy(() => import("ui/people/PeoplePage"));
const ComplaintsPage = React.lazy(() => import("ui/complaints/ComplaintsPage"));
const InstantsPage = React.lazy(() => import("ui/instant/InstantsPage"));

export default function CurrentPage() {
    const page = useSelector((state: ClientState) => state.navigation.page);
    const positioned = useSelector(isDetailedPostingPositioned);
    const googlePlayProhibited = useSelector(
        (state: ClientState) => isGooglePlayHiding(state)
            && isFeedGeneralReady(state, REL_CURRENT, "timeline")
            && (
                !isFeedSheriff(state, REL_CURRENT, "timeline", SHERIFF_GOOGLE_PLAY_TIMELINE)
                || isFeedSheriffMarked(state, REL_CURRENT, "timeline", SHERIFF_GOOGLE_PLAY_TIMELINE)
            )
    );

    useEffect(() => {
        if (
            page !== "timeline"
            && page !== "news"
            && !isSavedFeed(page)
            && page !== "explore"
            && (page !== "detailedposting" || !positioned)
        ) {
            setTimeout(() => window.scrollTo(0, 0));
        }
    }, [page, positioned]);

    if (googlePlayProhibited) {
        return <GooglePlayProhibitedPage/>;
    }

    switch (page) {
        case "timeline":
            return <TimelinePage/>;
        case "profile":
            return <ProfilePage/>;
        case "detailedposting":
            return <DetailedPostingPage/>;
        case "compose":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <ComposePage/>
                </Suspense>
            );
        case "settings":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <SettingsPage/>
                </Suspense>
            );
        case "news":
            return <NewsPage/>;
        case "favorites":
        case "read-later":
            return <SavedPage feedName={page}/>;
        case "people":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <PeoplePage/>
                </Suspense>
            );
        case "complaints":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <ComplaintsPage/>
                </Suspense>
            );
        case "search":
            return <SearchPage/>;
        case "explore":
            return <ExplorePage/>;
        case "activepeople":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <ActivePeoplePage/>
                </Suspense>
            );
        case "trending":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <TrendingPage/>
                </Suspense>
            );
        case "discussions":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <DiscussionsPage/>
                </Suspense>
            );
        case "instants":
            return (
                <Suspense fallback={<Loading overlay large/>}>
                    <InstantsPage/>
                </Suspense>
            );
        default:
            return null;
    }
}
