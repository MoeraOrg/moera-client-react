import { isAtHomeNode, isAtNode } from "state/node/selectors";
import { ClientState } from "state/state";

export function isAtTimelinePage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "timeline";
}

export function isAtProfilePage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "profile";
}

export function isAtDetailedPostingPage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "detailedposting";
}

export function isAtComposePage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "compose";
}

export function isAtSettingsPage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "settings";
}

export function isAtNewsPage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "news";
}

export function isAtFavoritesPage(state: ClientState): boolean {
    return state.navigation.page === "favorites" && isAtNode(state) && isAtHomeNode(state);
}

export function isAtReadLaterPage(state: ClientState): boolean {
    return state.navigation.page === "read-later" && isAtNode(state) && isAtHomeNode(state);
}

export function isAtPeoplePage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "people";
}

export function isAtComplaintsPage(state: ClientState): boolean {
    return isAtNode(state) && state.navigation.page === "complaints";
}

export function isInProfilePages(state: ClientState): boolean {
    return isAtTimelinePage(state) || isAtProfilePage(state) || isAtPeoplePage(state) || isAtComplaintsPage(state);
}

export function isAtRemovalPage(state: ClientState): boolean {
    return state.navigation.page === "removal";
}

export function isAtGrantPage(state: ClientState): boolean {
    return state.navigation.page === "grant";
}

export function isAtSearchPage(state: ClientState): boolean {
    return state.navigation.page === "search";
}

export function isAtExplorePage(state: ClientState): boolean {
    return state.navigation.page === "explore";
}

export function isAtActivePeoplePage(state: ClientState): boolean {
    return state.navigation.page === "activepeople";
}

export function isInExplorePages(state: ClientState): boolean {
    return isAtExplorePage(state)
        || isAtActivePeoplePage(state)
        || isAtTrendingPage(state)
        || isAtDiscussionsPage(state);
}

export function isAtInstantsPage(state: ClientState): boolean {
    return state.navigation.page === "instants";
}

export function isAtConnectPage(state: ClientState): boolean {
    return state.navigation.page === "connect";
}

export function isAtSignUpPage(state: ClientState): boolean {
    return state.navigation.page === "signup";
}

export function isAtMnemonicPage(state: ClientState): boolean {
    return state.navigation.page === "mnemonic";
}

export function isAtRecommendationLanguagesPage(state: ClientState): boolean {
    return state.navigation.page === "recommendation-languages";
}

export function isAtStartReadingPage(state: ClientState): boolean {
    return state.navigation.page === "start-reading";
}

export function isAtEmailVerifiedPage(state: ClientState): boolean {
    return state.navigation.page === "email-verified";
}

export function isAtVerifyEmailPage(state: ClientState): boolean {
    return state.navigation.page === "verify-email";
}

export function isAtTrendingPage(state: ClientState): boolean {
    return state.navigation.page === "trending";
}

export function isAtDiscussionsPage(state: ClientState): boolean {
    return state.navigation.page === "discussions";
}

export function isBottomMenuVisible(state: ClientState): boolean {
    return state.navigation.bottomMenuVisible;
}
