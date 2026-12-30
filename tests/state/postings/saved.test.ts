import { Node, StoryInfo } from "api";
import { ActionContext } from "state/action-types";
import { emptyFeed } from "state/feeds/empty";
import feedsReducer from "state/feeds/reducer";
import { postingSave } from "state/postings/actions";
import postingsReducer from "state/postings/reducer";
import sagas from "state/postings/sagas";
import postingTriggers from "state/postings/triggers";
import { ClientState } from "state/state";
import { dispatch } from "state/store-sagas";
import {
    storyAdded, storyDelete, storyDeleted, storyRemindersUpdate, storyRemindersUpdated
} from "state/stories/actions";
import storySagas from "state/stories/sagas";
import { collectTriggers, invokeTriggers } from "state/trigger";
import { REL_HOME } from "util/rel-node-name";

jest.mock("api", () => ({
    Node: {
        republishPosting: jest.fn(), republishRemotePosting: jest.fn(), deleteStory: jest.fn(),
        updateStoryReadLaterSettings: jest.fn()
    }
}));
jest.mock("state/store-sagas", () => ({
    dispatch: jest.fn(),
    select: (selector: (state: ClientState) => unknown) => selector(mockState)
}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/browser", () => ({}));
jest.mock("ui/instant/instant-types", () => ({getInstantTypeDetails: () => null, getInstantSummary: () => ""}));
jest.mock("i18next", () => ({t: (key: string) => key}));
jest.mock("i18n", () => ({}));
jest.mock("util/media-images", () => ({}));
jest.mock("util/html", () => ({replaceEmojis: (text: string) => text}));
jest.mock("util/text", () => ({}));

const context = {ownerNameOrUrl: "alice_0", homeOwnerName: "me_0", homeOwnerNameOrUrl: "me_0"} as ActionContext;
const mockState = {
    home: {owner: {name: context.homeOwnerName}}, node: {owner: {name: context.ownerNameOrUrl}}
} as unknown as ClientState;
const save = sagas.find(entry => entry.action === "POSTING_SAVE")!.saga;
const remove = storySagas.find(entry => entry.action === "STORY_DELETE")!.saga;
const updateReminders = storySagas.find(entry => entry.action === "STORY_REMINDERS_UPDATE")!.saga;
const story: StoryInfo = {
    id: "star", feedName: "favorites", storyType: "posting-added", postingId: "copy",
    remoteNodeName: "alice_0", remotePostingId: "original", createdAt: 42, publishedAt: 42, moment: 42
};

beforeEach(() => {
    jest.clearAllMocks();
});

test("publishes just to favorites without changing the home posting's visibility", async () => {
    const action = {...postingSave("copy", REL_HOME, "favorites"), context};
    await save(action);

    expect(Node.republishPosting).toHaveBeenCalledWith(action, REL_HOME, "copy", {
        publications: [{feedName: "favorites", viewed: true, read: true}]
    });
    expect(Node.republishRemotePosting).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: "FLASH_BOX", payload: expect.objectContaining({message: "added-to-favorites"})
    }));
});

test("queues a remote posting for read-later on the home node", async () => {
    const action = {...postingSave("original", "alice_0", "read-later"), context};
    await save(action);

    expect(Node.republishRemotePosting).toHaveBeenCalledWith(action, REL_HOME, "alice_0", "original", {
        remoteFeedName: "timeline", publications: [{feedName: "read-later", viewed: true, read: false}]
    });
    expect(Node.republishPosting).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: "FLASH_BOX", payload: expect.objectContaining({message: "added-to-read-later"})
    }));
});

test("reports a failed save without announcing success", async () => {
    const error = new Error("failed");
    jest.mocked(Node.republishPosting).mockRejectedValueOnce(error);
    await save({...postingSave("copy", REL_HOME, "read-later"), context});
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN", payload: {e: error}}));
});

test.each([
    {nodeName: REL_HOME, original: {posting: {id: "original"}}},
    {nodeName: "me_0", original: {picked: [{nodeName: "bob_0", postingId: "repost"}]}}
])("loads the new home copy while viewing the original or a repost (%p)", ({nodeName, original}) => {
    const state = {
        ...mockState,
        feeds: {}, postings: {alice_0: {original}}
    } as unknown as ClientState;
    const store = {getState: () => state, dispatch: jest.fn()};
    invokeTriggers(collectTriggers(postingTriggers), {...storyAdded(nodeName, story), context}, store);
    expect(store.dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: "POSTING_LOAD", payload: expect.objectContaining({nodeName, id: "copy"})
    }));
});

test("does not load a copy from another node's saved feed when viewing the original", () => {
    const state = {
        ...mockState,
        feeds: {}, postings: {alice_0: {original: {posting: {id: "original"}}}}
    } as unknown as ClientState;
    const store = {getState: () => state, dispatch: jest.fn()};
    invokeTriggers(collectTriggers(postingTriggers), {...storyAdded("bob_0", story), context}, store);
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({type: "POSTING_LOAD"}));
});

test.each([false, true])("sets reminders to %s on the home save and updates both caches", async enableReminders => {
    const action = {...storyRemindersUpdate("saved", "copy", enableReminders), context};
    await updateReminders(action);

    expect(Node.updateStoryReadLaterSettings).toHaveBeenCalledWith(action, REL_HOME, "saved", {enableReminders});
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: "STORY_REMINDERS_UPDATED", payload: action.payload, cause: action
    }));
    const updated = {...storyRemindersUpdated(action.payload), context};
    const saved = {...story, id: "saved", feedName: "read-later", enableReminders: !enableReminders};
    const feeds = {me_0: {"read-later": {...emptyFeed, stories: [saved]}}};
    expect(feedsReducer(feeds, updated).me_0?.["read-later"]?.stories).toEqual([{...saved, enableReminders}]);
    const other = {feedName: "favorites", storyId: "star", moment: 42, publishedAt: 42};
    const ref = {
        feedName: "read-later", storyId: saved.id, moment: 42, publishedAt: 42, enableReminders: !enableReminders
    };
    const postings = {
        me_0: {copy: {posting: {feedReferences: [other, ref]}}}
    } as unknown as ClientState["postings"];
    expect(postingsReducer(postings, updated).me_0?.copy?.posting?.feedReferences)
        .toEqual([other, {...ref, enableReminders}]);
    expect(feedsReducer({}, updated)).toEqual({});
    expect(postingsReducer({}, updated)).toEqual({});
});

test("reports a failed reminder update without changing the save", async () => {
    const error = new Error("offline");
    jest.mocked(Node.updateStoryReadLaterSettings).mockRejectedValueOnce(error);
    await updateReminders({...storyRemindersUpdate("saved", "copy", false), context});
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN", payload: {e: error}}));
});

test("removing a favorite deletes just its home story and preserves the read-later reference", async () => {
    const action = {...storyDelete(REL_HOME, story, "favorites", "copy"), context};
    await remove(action);

    expect(Node.deleteStory).toHaveBeenCalledWith(action, REL_HOME, "star");
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: "STORY_DELETED", payload: action.payload
    }));
    const other = {feedName: "read-later", storyId: "later", publishedAt: 23, moment: 23};
    const state = {
        me_0: {copy: {posting: {id: "copy", feedReferences: [other]}}}
    } as unknown as ClientState["postings"];
    const added = postingsReducer(state, {...storyAdded(REL_HOME, story), context});
    expect(added.me_0?.copy?.posting?.feedReferences).toHaveLength(2);
    const deleted = postingsReducer(added, {...storyDeleted(REL_HOME, story, "favorites", "copy"), context});
    expect(deleted.me_0?.copy?.posting?.feedReferences).toEqual([other]);
});

test("delivery of both the delete response and home event counts the removal once", () => {
    const feeds = {me_0: {favorites: {...emptyFeed, after: Number.MIN_SAFE_INTEGER}}};
    const added = feedsReducer(feeds, {...storyAdded(REL_HOME, story), context});
    const deletion = {...storyDeleted(REL_HOME, story, "favorites", "copy"), context};
    const removed = feedsReducer(feedsReducer(added, deletion), deletion);
    expect(removed.me_0?.favorites?.stories).toHaveLength(0);
    expect(removed.me_0?.favorites?.status.total).toBe(0);
});
