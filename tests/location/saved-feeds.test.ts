import { LocationInfo, locationBuild, locationTransform } from "location";
import { ActionContext } from "state/action-types";
import feedsReducer from "state/feeds/reducer";
import feedTriggers from "state/feeds/triggers";
import { goToFavorites, goToPosting, goToReadLater } from "state/navigation/actions";
import navigationReducer from "state/navigation/reducer";
import { ClientState } from "state/state";
import { collectTriggers, invokeTriggers } from "state/trigger";
import { REL_CURRENT } from "util/rel-node-name";

jest.mock("api", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("i18next", () => ({t: (key: string) => key}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/instant/instant-types", () => ({}));
jest.mock("ui/browser", () => ({}));
jest.mock("util/media-images", () => ({}));

describe.each([
    {feedName: "favorites", navigate: goToFavorites},
    {feedName: "read-later", navigate: goToReadLater}
])("navigation to $feedName", ({feedName, navigate}) => {
    test.each([
        ["", null],
        ["?before=1234567890123", 1234567890123],
        ["?before=0", 0],
        ["?before=null", null]
    ])("opens a home-only feed with query %s", (query, at) => {
        const destination = LocationInfo.fromUrl("/" + feedName, query, null);
        expect(locationTransform(new LocationInfo(), destination)).toMatchObject([
            {type: "GO_TO_PAGE", payload: {page: feedName, homeOnly: true, details: {at}}}
        ]);
    });

    test("loads the requested range and builds a private URL with the saved position", () => {
        const context = {ownerNameOrUrl: "me_0", homeOwnerNameOrUrl: "me_0"} as ActionContext;
        const action = {...navigate(12345), context};
        const root = {api: "https://me/moera/api", location: "https://me"};
        const state = {
            node: {owner: {name: "me_0"}, root}, home: {owner: {name: "me_0"}, root},
            lightbox: {show: false}, navigation: navigationReducer(undefined, action),
            feeds: feedsReducer(undefined, action)
        } as unknown as ClientState;
        const store = {getState: () => state, dispatch: jest.fn()};
        invokeTriggers(collectTriggers(feedTriggers), action, store);
        expect(store.dispatch).toHaveBeenCalledTimes(3);
        for (const type of ["FEED_STATUS_LOAD", "FEED_PAST_SLICE_LOAD", "FEED_FUTURE_SLICE_LOAD"]) {
            expect(store.dispatch).toHaveBeenCalledWith(expect.objectContaining({
                type, payload: {nodeName: REL_CURRENT, feedName}
            }));
        }
        expect(locationBuild(state, new LocationInfo())).toMatchObject({
            title: "feed-title." + feedName, noIndexPage: true, canonicalUrl: "https://me/" + feedName + "?before=12345"
        });
    });

    test("opening a posting from the feed gives the same navigation state as opening it directly", () => {
        const feed = navigationReducer(undefined, navigate());
        const action = goToPosting("p");
        expect(navigationReducer(feed, action)).toEqual(navigationReducer(undefined, action));
    });
});
