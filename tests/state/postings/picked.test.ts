import { beforeEach, expect, jest, test } from '@jest/globals';

import { Node, NodeApiError, PostingInfo } from "api";
import { ClientAction } from "state/action";
import { ActionContext } from "state/action-types";
import { fillActivityReactionsInPostings } from "state/activityreactions/sagas";
import { fillBlockedOperationsInPostings } from "state/blockedoperations/sagas";
import { postingPickedLoad } from "state/postings/actions";
import reducer from "state/postings/reducer";
import sagas from "state/postings/sagas";
import { getHomePostingByRemote, getPosting, getPostingCommentsSubscriptionId } from "state/postings/selectors";
import { collectSagas, invokeSaga } from "state/saga";
import { ClientState } from "state/state";
import { dispatch } from "state/store-sagas";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";

jest.mock("api", () => ({
    Node: {
        getCachedRemotePosting: jest.fn(), getPosting: jest.fn(), searchActivityReactions: jest.fn(),
        searchBlockedByUsers: jest.fn(), searchSubscriptions: jest.fn()
    },
    NodeApiError: jest.requireActual<typeof import("api/error")>("api/error").NodeApiError
}));
jest.mock("state/store-sagas", () => ({
    dispatch: jest.fn(),
    select: (selector?: (state: ClientState) => unknown) => selector ? selector(mockState) : mockState
}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/browser", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("util/media-images", () => ({}));
jest.mock("util/text", () => ({}));
jest.mock("util/html", () => ({safeHtml: (text: string) => text, safePreviewHtml: (text: string) => text}));

const context = {ownerNameOrUrl: "alice_0", homeOwnerName: "me_0", homeOwnerNameOrUrl: "me_0"} as ActionContext;
let mockState: ClientState;
const action = {...postingPickedLoad("original", REL_CURRENT), context};
const load = () => invokeSaga(collectSagas(sagas), action);

beforeEach(() => {
    mockState = {
        node: {owner: {name: "alice_0"}, root: {api: "https://alice/api"}},
        home: {owner: {name: "me_0"}, root: {location: "https://me", api: "https://me/api"}, introduced: true},
        tokens: {"https://me": {token: "token", permissions: []}}, postings: {}, remoteMedia: {}
    } as unknown as ClientState;
    jest.mocked(dispatch).mockImplementation((event: ClientAction) => {
        mockState.postings = reducer(mockState.postings, {...event, context});
    });
});

test("loads a picked posting and its related data under the home node and local ID", async () => {
    const original = {remoteNodeName: "alice_0", remotePostingId: "original"};
    jest.mocked(Node.getCachedRemotePosting).mockResolvedValue({
        id: "copy", receiverName: "alice_0", receiverPostingId: "original", body: {text: "Saved"},
        clientReaction: {negative: false, emoji: 42, createdAt: 1}, blockedOperations: ["addComment"],
        media: [{remoteMedia: {id: "attachment", nodeName: "alice_0", mediaId: "image"}, embedded: false}],
        linkedPostings: [{id: "linked", body: {text: "Linked"}}]
    } as PostingInfo);
    jest.mocked(Node.searchSubscriptions).mockResolvedValue([
        {...original, id: "sub", type: "posting-comments", reason: "user", createdAt: 1}
    ]);

    await load();

    expect(Node.getCachedRemotePosting).toHaveBeenCalledWith(
        action, REL_HOME, "alice_0", "original", ["posting.not-found"]
    );
    expect(Node.searchActivityReactions).not.toHaveBeenCalled();
    expect(Node.searchBlockedByUsers).not.toHaveBeenCalled();
    expect(getHomePostingByRemote(mockState, "alice_0", "original")).toMatchObject({
        id: "copy", clientReaction: {emoji: 42}, blockedOperations: ["addComment"]
    });
    expect(getPosting(mockState, "linked", REL_HOME)?.body.text).toBe("Linked");
    expect(getPosting(mockState, "copy", REL_CURRENT)).toBeNull();
    expect(getPostingCommentsSubscriptionId(mockState, "copy", REL_HOME)).toBe("sub");
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({type: "REMOTE_MEDIA_LOAD", cause: action}));
    expect(Node.getPosting).not.toHaveBeenCalled();
});

test("only copies with both remote identifiers receive reactions and node-wide blocks", async () => {
    const copy = {id: "copy", receiverName: "bob_0", receiverPostingId: "original"} as PostingInfo;
    const incomplete = {id: "incomplete", receiverName: "bob_0"} as PostingInfo;
    const postings = [copy, incomplete, {id: "local"} as PostingInfo];
    jest.mocked(Node.searchActivityReactions).mockResolvedValue([
        {remoteNodeName: "bob_0", remotePostingId: "original", negative: false, emoji: 42, createdAt: 1}
    ]);
    jest.mocked(Node.searchBlockedByUsers).mockResolvedValue([
        {id: "block", nodeName: "bob_0", blockedOperation: "comment", createdAt: 1}
    ]);

    await fillActivityReactionsInPostings(null, postings, REL_CURRENT);
    await fillBlockedOperationsInPostings(null, postings, REL_CURRENT);

    const remotePostings = [{nodeName: "bob_0", postingId: "original"}];
    expect(Node.searchActivityReactions).toHaveBeenCalledWith(null, REL_HOME, {postings: remotePostings});
    expect(Node.searchBlockedByUsers).toHaveBeenCalledWith(null, REL_HOME, expect.objectContaining({
        postings: remotePostings
    }));
    expect(copy).toMatchObject({clientReaction: {emoji: 42}, blockedOperations: ["addComment"]});
    expect(incomplete).toEqual({id: "incomplete", receiverName: "bob_0"});
});

test("skips the lookup when the home node is known but disconnected", async () => {
    mockState.tokens = {};
    await load();
    expect(Node.getCachedRemotePosting).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
});

test("a cache miss neither loads the original nor reports an error", async () => {
    jest.mocked(Node.getCachedRemotePosting).mockRejectedValue(new NodeApiError("posting.not-found", "Missing"));
    await load();
    expect(Node.getCachedRemotePosting).toHaveBeenCalledTimes(1);
    expect(Node.getPosting).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
});

test("reports lookup failures other than a cache miss", async () => {
    const error = new Error("Request failed");
    jest.mocked(Node.getCachedRemotePosting).mockRejectedValue(error);
    await load();
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN", payload: {e: error}}));
});
