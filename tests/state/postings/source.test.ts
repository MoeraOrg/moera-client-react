import { beforeEach, expect, jest, test } from '@jest/globals';

import { Node, PostingInfo, StoryInfo } from "api";
import { ActionContext } from "state/action-types";
import { fillActivityReaction, fillActivityReactionsInStories } from "state/activityreactions/sagas";
import { fillBlockedOperations, fillBlockedOperationsInStories } from "state/blockedoperations/sagas";
import { postingLoad } from "state/postings/actions";
import { ClientState } from "state/state";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";

jest.mock("api", () => ({Node: {searchActivityReactions: jest.fn(), searchBlockedByUsers: jest.fn()}}));
jest.mock("state/store-sagas", () => ({
    select: (selector: (state: ClientState) => unknown) => selector(mockState)
}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/browser", () => ({}));

const context = {ownerNameOrUrl: "alice_0", homeOwnerName: "me_0", homeOwnerNameOrUrl: "me_0"} as ActionContext;
let mockState: ClientState;

beforeEach(() => {
    mockState = {
        node: {owner: {name: "alice_0"}, root: {api: "https://alice/api"}},
        home: {owner: {name: "me_0"}, root: {location: "https://me", api: "https://me/api"}},
        tokens: {"https://me": {token: "token", permissions: []}}
    } as unknown as ClientState;
});

function navigateHome(): void {
    mockState.node.owner.name = mockState.home.owner.name;
    mockState.node.root = mockState.home.root;
}

test("resolves REL_CURRENT from the current state after navigating home", async () => {
    const caller = {...postingLoad("copy", REL_CURRENT), context};
    const posting = {id: "copy", receiverName: "bob_0", receiverPostingId: "original"} as PostingInfo;

    navigateHome();
    await fillActivityReaction(caller, posting, REL_CURRENT);
    await fillBlockedOperations(caller, posting, REL_CURRENT);

    expect(Node.searchActivityReactions).not.toHaveBeenCalled();
    expect(Node.searchBlockedByUsers).not.toHaveBeenCalled();
});

test.each([
    {atHome: false, source: REL_HOME, calls: 0},
    {atHome: false, source: REL_CURRENT, calls: 1},
    {atHome: true, source: REL_CURRENT, calls: 0},
    {atHome: true, source: "bob_0", calls: 1}
])("loads reactions and blocks for stories by source $source with atHome=$atHome", async ({atHome, source, calls}) => {
    if (atHome) {
        navigateHome();
    }
    const posting = {id: "copy", receiverName: "alice_0", receiverPostingId: "original"} as PostingInfo;
    const stories = [{posting} as StoryInfo];
    jest.mocked(Node.searchActivityReactions).mockResolvedValue([]);
    jest.mocked(Node.searchBlockedByUsers).mockResolvedValue([]);

    await fillActivityReactionsInStories(null, stories, source);
    await fillBlockedOperationsInStories(null, stories, source);

    expect(Node.searchActivityReactions).toHaveBeenCalledTimes(calls);
    expect(Node.searchBlockedByUsers).toHaveBeenCalledTimes(calls);
});
