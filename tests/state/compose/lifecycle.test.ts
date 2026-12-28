import { DraftInfo, PostingInfo } from "api";
import { eventAction } from "api/events";
import type { ClientAction } from "state/action";
import type { WithContext } from "state/action-types";
import {
    composeClose,
    composeDraftListItemSet,
    composeDraftListLoaded,
    composeDraftLoaded,
    composeDraftSaved,
    composeDraftSelect,
    composeOpen,
    composePostedAsync,
    composePostingLoaded,
    composePostSucceeded,
    composePreview
} from "state/compose/actions";
import composeReducer from "state/compose/reducer";
import { isComposeActive } from "state/compose/selectors";
import composeTriggers from "state/compose/triggers";
import { isConnectedToHome } from "state/home/selectors";
import { boot, goToCompose, goToFavorites, goToReadLater, goToTimeline } from "state/navigation/actions";
import navigationReducer from "state/navigation/reducer";
import { ownerSwitch } from "state/node/actions";
import type { ClientState } from "state/state";
import { collectTriggers, invokeTriggers } from "state/trigger";

jest.mock("api", () => ({}));
jest.mock("state/home/selectors", () => ({isConnectedToHome: jest.fn()}));
jest.mock("state/node/selectors", () => ({isAtNode: () => true, getOwnerName: () => "alice_0"}));
jest.mock("ui/browser", () => ({isAndroidApp: () => true}));
jest.mock("util/html", () => ({safeHtml: (text: string) => text}));
jest.mock("util/media-images", () => ({}));
jest.mock("i18n", () => ({}));

const triggers = collectTriggers(composeTriggers);
const posting = {id: "post", body: {text: "Body"}} as PostingInfo;
const draft = {id: "draft", body: {text: "Draft"}} as DraftInfo;

function createComposer(connected = true) {
    jest.mocked(isConnectedToHome).mockReturnValue(connected);
    let state = {} as ClientState;
    const actions: ClientAction[] = [];
    const getState = () => state;
    const dispatch = <T extends ClientAction>(action: T): T => {
        actions.push(action);
        state = {
            ...state,
            compose: composeReducer(state.compose, action),
            navigation: navigationReducer(state.navigation, action)
        };
        invokeTriggers(triggers, action as WithContext<ClientAction>, {getState, dispatch});
        return action;
    };
    dispatch(boot());
    return {dispatch, getState, actions, types: () => actions.map(action => action.type)};
}

test("an embedded editor starts ready on Android and switches drafts without changing the feed URL", () => {
    const {dispatch, getState, types} = createComposer();
    dispatch(goToFavorites());
    expect(isComposeActive(getState())).toBe(false);
    dispatch(composeOpen());
    expect(isComposeActive(getState())).toBe(true);
    expect(getState().compose.ready).toBe(true);
    expect(types()).toContain("COMPOSE_DRAFT_LIST_LOAD");
    expect(types()).not.toContain("COMPOSE_SHARED_TEXT_LOAD");
    dispatch(composeDraftListLoaded([draft]));
    dispatch(composeDraftSelect(draft.id));
    expect(types()).toContain("COMPOSE_DRAFT_LOAD");
    expect(getState().compose.ready).toBe(false);
    dispatch(composeDraftLoaded(draft));
    expect(getState().compose.ready).toBe(true);
    dispatch(composeDraftSaved(null, draft));
    dispatch(goToReadLater());
    expect(getState().compose.draftId).toBe(draft.id);
    expect(types()).not.toContain("UPDATE_LOCATION");
    dispatch(composePreview());
    dispatch(composeClose());
    expect(isComposeActive(getState())).toBe(false);
    expect(getState().compose).toMatchObject({ready: false, draft: null, draftId: null, showPreview: false});
});

test("a page opens synchronously and survives the previous embedded editor unmounting", () => {
    const {dispatch, getState, types} = createComposer();
    dispatch(goToFavorites());
    dispatch(composeOpen());
    dispatch(composeDraftSaved(null, draft));
    dispatch(goToCompose(posting.id));
    dispatch(composeClose());
    expect(types()).toContain("COMPOSE_POSTING_LOAD");
    expect(getState().compose).toMatchObject({postingId: posting.id, draft: null, ready: false});
    dispatch(composePostingLoaded(posting));
    expect(getState().compose.ready).toBe(true);
    dispatch(goToTimeline());
    expect(isComposeActive(getState())).toBe(false);
    dispatch(composeOpen());
    expect(getState().compose).toMatchObject({postingId: null, posting: null, ready: true});
});

test("embedded and standalone forms share one draft list, including its pending load", () => {
    const {dispatch, getState, types} = createComposer();
    dispatch(goToFavorites());
    dispatch(composeOpen());
    dispatch(composeClose());
    expect(getState().compose.loadingDraftList).toBe(true);
    dispatch(goToCompose());
    dispatch(composeDraftListLoaded([draft]));
    const list = getState().compose.draftList;
    dispatch(composeDraftSelect(draft.id));
    dispatch(composeDraftLoaded(draft));
    dispatch(goToTimeline());
    dispatch(composeOpen());
    expect(getState().compose.draftList).toBe(list);
    expect(getState().compose).toMatchObject({draftId: null, loadedDraftList: true, loadingDraftList: false});
    expect(types().filter(type => type === "COMPOSE_DRAFT_LIST_LOAD")).toHaveLength(1);
});

test("the shared draft list tracks home events while the editor is closed", () => {
    const {dispatch, getState, types} = createComposer();
    dispatch(composeOpen());
    dispatch(composeDraftListLoaded([draft]));
    dispatch(composeClose());
    const details = {
        sourceNode: "alice_0", id: draft.id, draftType: "new-posting" as const, receiverName: "alice_0",
        receiverPostingId: "", receiverCommentId: ""
    };
    dispatch(eventAction({...details, type: "DRAFT_UPDATED"}, "HOME"));
    expect(types()).toContain("COMPOSE_DRAFT_LIST_ITEM_RELOAD");
    dispatch(eventAction({...details, type: "DRAFT_DELETED"}, "HOME"));
    dispatch(goToCompose());
    expect(getState().compose.draftList).toEqual([]);
    expect(types().filter(type => type === "COMPOSE_DRAFT_LIST_LOAD")).toHaveLength(1);
});

test("an initial draft list response preserves saves and deletions made during the request", () => {
    const {dispatch, getState} = createComposer();
    dispatch(composeOpen());
    dispatch(composeClose());
    dispatch(composeDraftListItemSet(draft.id, {...draft, createdAt: 2}));
    dispatch(eventAction({
        type: "DRAFT_DELETED", sourceNode: "alice_0", id: "deleted", draftType: "new-posting",
        receiverName: "alice_0", receiverPostingId: "", receiverCommentId: ""
    }, "HOME"));
    dispatch(goToCompose());
    dispatch(composeDraftListLoaded([{...draft, id: "deleted"}, {...draft, id: "other", createdAt: 1}]));
    expect(getState().compose.draftList.map(item => item.id)).toEqual(["draft", "other"]);
});

test("deleting the requested draft during loading leaves the editor ready for a new post", () => {
    const {dispatch, getState} = createComposer();
    dispatch(composeOpen(null, draft.id));
    expect(getState().compose.loadingDraft).toBe(true);
    dispatch(eventAction({
        type: "DRAFT_DELETED", sourceNode: "alice_0", id: draft.id, draftType: "new-posting",
        receiverName: "alice_0", receiverPostingId: "", receiverCommentId: ""
    }, "HOME"));
    expect(getState().compose).toMatchObject({loadingDraft: false, ready: true, draftId: null});
});

test("switching the receiving node invalidates the shared list even when the editor is closed", () => {
    const {dispatch, getState, types} = createComposer();
    dispatch(composeOpen());
    dispatch(composeDraftListLoaded([draft]));
    dispatch(composeClose());
    dispatch(ownerSwitch("bob_0", "https://bob.example"));
    expect(getState().compose).toMatchObject({draftList: [], loadedDraftList: false, loadingDraftList: false});
    dispatch(composeOpen());
    expect(getState().compose.loadingDraftList).toBe(true);
    expect(types().filter(type => type === "COMPOSE_DRAFT_LIST_LOAD")).toHaveLength(2);
});

test("a fresh editor without a home connection skips draft requests", () => {
    const {dispatch, getState, types} = createComposer(false);
    dispatch(composeOpen());
    expect(getState().compose).toMatchObject({ready: true, draftList: [], draftId: null});
    expect(types()).not.toContain("COMPOSE_DRAFT_LIST_LOAD");
    expect(types()).not.toContain("COMPOSE_DRAFT_LOAD");
});

test("opening an editor after boot loads the requested draft and the shared list", () => {
    const {dispatch, getState, types} = createComposer();
    dispatch(composeOpen(null, draft.id));
    expect(types()).toContain("COMPOSE_DRAFT_LOAD");
    expect(types()).toContain("COMPOSE_DRAFT_LIST_LOAD");
    expect(getState().compose).toMatchObject({draftId: draft.id, loadingDraft: true, ready: false});
    dispatch(composeDraftLoaded(draft));
    expect(getState().compose.ready).toBe(true);
});

test("embedded editing detects conflicts and updates the timeline before resetting", () => {
    const {dispatch, getState, types} = createComposer();
    dispatch(goToFavorites());
    dispatch(composeOpen(posting.id));
    expect(types()).toContain("COMPOSE_POSTING_LOAD");
    dispatch(composePostingLoaded(posting));
    dispatch(eventAction({type: "POSTING_UPDATED", sourceNode: "alice_0", id: posting.id}, "NODE"));
    expect(getState().compose.conflict).toBe(true);
    dispatch(composePostSucceeded({
        ...posting, feedReferences: [{feedName: "timeline", storyId: "story", publishedAt: 1, moment: 1}]
    }));
    expect(types()).toContain("STORY_UPDATED");
    expect(types()).not.toContain("STORY_ADDED");
    expect(types()).not.toContain("JUMP_NEAR");
    expect(getState().compose).toMatchObject({ready: true, postingId: null, conflict: false});
});

test("a standalone editor reads Android shares, tracks the draft URL and navigates after posting", () => {
    const {dispatch, types, actions} = createComposer();
    dispatch(goToCompose());
    expect(types()).toContain("COMPOSE_SHARED_TEXT_LOAD");
    dispatch(composeDraftSaved(null, draft));
    expect(types()).toContain("UPDATE_LOCATION");
    dispatch(composePostSucceeded(posting));
    expect(actions).toContainEqual(expect.objectContaining({
        type: "JUMP_NEAR", payload: expect.objectContaining({path: "/post/post"})
    }));
});

test.each([composePostSucceeded(posting), composePostedAsync(null)])(
    "an embedded editor resets for the next post after $type", action => {
        const {dispatch, getState, types} = createComposer();
        dispatch(goToFavorites());
        dispatch(composeOpen());
        dispatch(composeDraftSaved(null, draft));
        const formId = getState().compose.formId;
        dispatch(action);
        expect(getState().compose).toMatchObject({ready: true, draft: null, draftId: null, beingPosted: false});
        expect(getState().compose.formId).toBeGreaterThan(formId);
        expect(types()).not.toContain("JUMP_NEAR");
        expect(types()).not.toContain("UPDATE_LOCATION");
        if (action.type === "COMPOSE_POST_SUCCEEDED") {
            expect(types()).toContain("POSTING_SET");
        }
    }
);
