import { DraftInfo, DraftText, Node, PostingInfo, PostingSourceText, PostingText } from "api";
import type { ClientAction } from "state/action";
import type { ActionContext } from "state/action-types";
import {
    composeClose,
    composeDraftListItemReload,
    composeDraftListLoad,
    composeDraftListLoaded,
    composeDraftLoad,
    composeDraftSave,
    composeDraftSelect,
    composeOpen,
    composePost,
    composePostedAsync,
    composePostingLoad
} from "state/compose/actions";
import reducer from "state/compose/reducer";
import sagas from "state/compose/sagas";
import { goToCompose } from "state/navigation/actions";
import { ownerSwitch } from "state/node/actions";
import { collectSagas, invokeSaga } from "state/saga";
import { ClientState } from "state/state";
import { dispatch, select } from "state/store-sagas";

jest.mock("api", () => ({Node: {
    createDraft: jest.fn(), getDraft: jest.fn(), getDrafts: jest.fn(), getPosting: jest.fn(), createPosting: jest.fn()
}}));
jest.mock("state/init-barriers", () => ({mutuallyIntroduced: async () => {}}));
jest.mock("state/store-sagas", () => ({dispatch: jest.fn(), select: jest.fn()}));
jest.mock("state/feeds/selectors", () => ({getFeedState: () => ({anchor: 123})}));
jest.mock("state/postings/sagas", () => ({loadPostingReferences: jest.fn()}));
jest.mock("state/drafts/sagas", () => ({}));
jest.mock("state/mediaupload/media-upload", () => ({updateMediaCaptions: jest.fn()}));
jest.mock("state/remotemedia/sagas", () => ({loadRemoteMediaInDraftAttachments: jest.fn()}));
jest.mock("ui/browser", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("util/html", () => ({safeHtml: (text: string) => text}));
jest.mock("util/media-images", () => ({}));

let compose = reducer(undefined, goToCompose());
let context: ActionContext;

beforeEach(() => {
    compose = reducer(undefined, goToCompose());
    context = {ownerName: "alice_0"} as ActionContext;
    (select as jest.Mock).mockImplementation((selector: (state: ClientState) => unknown) =>
        selector({
            compose,
            node: {owner: {name: context.ownerName}, root: {api: "https://alice.example/moera/api"}},
            navigation: {page: compose.mode === "page" ? "compose" : "favorites"}
        } as ClientState)
    );
    jest.mocked(dispatch).mockImplementation((action: ClientAction) => {
        compose = reducer(compose, action);
        if (action.type === "OWNER_SWITCH") {
            context = {...context, ownerName: action.payload.nodeName};
        }
    });
});

test("a list requested by the page is available to an embedded editor opened while it loads", async () => {
    const request = Promise.withResolvers<DraftInfo[]>();
    jest.mocked(Node.getDrafts).mockReturnValueOnce(request.promise);
    const action = composeDraftListLoad();
    dispatch(action);
    const loading = invokeSaga(collectSagas(sagas), {...action, context});
    await Promise.resolve();
    dispatch(composeOpen());
    request.resolve([{id: "shared", body: {text: "Shared"}} as DraftInfo]);
    await loading;
    expect(compose.draftList.map(draft => draft.id)).toEqual(["shared"]);
    expect(compose.loadingDraftList).toBe(false);
    expect(compose.loadedDraftList).toBe(true);
});

test("switching the receiving node discards its pending draft list request", async () => {
    const previous = Promise.withResolvers<DraftInfo[]>();
    jest.mocked(Node.getDrafts).mockReturnValueOnce(previous.promise)
        .mockResolvedValueOnce([{id: "new", body: {text: "New"}} as DraftInfo]);
    const handlers = collectSagas(sagas);
    const load = composeDraftListLoad();
    dispatch(load);
    const first = invokeSaga(handlers, {...load, context});
    await Promise.resolve();
    dispatch(ownerSwitch("bob_0", "https://bob.example"));
    const next = composeDraftListLoad();
    dispatch(next);
    await invokeSaga(handlers, {...next, context});
    previous.resolve([{id: "old", body: {text: "Old"}} as DraftInfo]);
    await first;
    expect(compose.draftList.map(draft => draft.id)).toEqual(["new"]);
});

test("an item reload can finish while the editor is closed", async () => {
    dispatch(composeOpen());
    dispatch(composeDraftListLoaded([]));
    jest.mocked(Node.getDraft).mockResolvedValueOnce({id: "shared", body: {text: "Shared"}} as DraftInfo);
    const pending = invokeSaga(collectSagas(sagas), {...composeDraftListItemReload("shared"), context});
    dispatch(composeClose());
    await pending;
    expect(compose.draftList.map(draft => draft.id)).toEqual(["shared"]);
});

test("only a standalone editor navigates after a post with pending compression", async () => {
    const handlers = collectSagas(sagas);
    dispatch(composeOpen());
    await invokeSaga(handlers, {...composePostedAsync(null), context});
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({type: "JUMP_NEAR"}));
    dispatch(goToCompose());
    await invokeSaga(handlers, {...composePostedAsync(null), context});
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: "JUMP_NEAR", payload: expect.objectContaining({path: "/timeline?before=123"})
    }));
});

function submitAction() {
    return composePost(null, {} as PostingText, {} as PostingSourceText, {}, false, {hideComments: false}, "key");
}

test("a late post response cannot redirect or clear another editor", async () => {
    const posting = Promise.withResolvers<PostingInfo>();
    jest.mocked(Node.createPosting).mockReturnValue(posting.promise);
    dispatch(composeOpen());
    const submitted = invokeSaga(collectSagas(sagas), {...submitAction(), context});
    dispatch(composeClose());
    dispatch(goToCompose(null, null, "New text"));
    posting.resolve({id: "first"} as PostingInfo);
    await submitted;
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({type: "COMPOSE_POST_SUCCEEDED"}));
    expect(compose.sharedText).toBe("New text");
});

test("a pending autosave is deleted after submission without touching the next draft", async () => {
    const previous = Promise.withResolvers<DraftInfo>();
    const posted = Promise.withResolvers<void>();
    jest.mocked(Node.createDraft).mockReturnValueOnce(previous.promise);
    jest.mocked(Node.createPosting).mockResolvedValue({id: "post"} as PostingInfo);
    const handlers = collectSagas(sagas);
    dispatch(composeOpen());
    jest.mocked(dispatch).mockImplementation(action => {
        compose = reducer(compose, action);
        if (action.type === "COMPOSE_POST_SUCCEEDED") {
            dispatch(composeDraftSelect(null));
            posted.resolve();
        }
    });
    const save = composeDraftSave(null, {draftType: "new-posting"} as DraftText);
    const saving = invokeSaga(handlers, {...save, context});
    const submitting = invokeSaga(handlers, {...submitAction(), context});
    await posted.promise;
    dispatch(composeDraftSelect("next"));
    previous.resolve({id: "previous", body: {text: "Old"}} as DraftInfo);
    await Promise.all([saving, submitting]);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: "COMPOSE_DRAFT_LIST_ITEM_DELETE", payload: {id: "previous", resetForm: false}
    }));
    expect(compose.draftId).toBe("next");
});

test("an autosave from an earlier form updates the shared list without selecting its draft", async () => {
    dispatch(composeDraftListLoaded([]));
    jest.mocked(Node.createDraft).mockResolvedValue({id: "previous", body: {text: "old"}} as DraftInfo);
    const saveAction = composeDraftSave(null, {draftType: "new-posting"} as DraftText);
    const pending = invokeSaga(collectSagas(sagas), Object.assign(saveAction, {context}));

    compose = reducer(compose, goToCompose(null, null, "New text"));
    await pending;
    expect(compose.draftList.map(draft => draft.id)).toEqual(["previous"]);
    expect(compose.draftId).toBeNull();
    expect(compose.sharedText).toBe("New text");
});

test("opening another draft starts its own load while the previous request is pending", async () => {
    const draftId = "e4d73042-d058-44ec-9fbc-36f87d3fb05d";
    const {promise, resolve} = Promise.withResolvers<DraftInfo>();
    jest.mocked(Node.getDraft).mockReturnValueOnce(promise)
        .mockResolvedValueOnce({id: draftId, body: {text: "Second"}} as DraftInfo);
    const handlers = collectSagas(sagas);
    compose = reducer(compose, goToCompose(null, "first"));
    const first = invokeSaga(handlers, Object.assign(composeDraftLoad(), {context}));
    await Promise.resolve();

    compose = reducer(compose, goToCompose(null, draftId.toUpperCase()));
    await invokeSaga(handlers, Object.assign(composeDraftLoad(), {context}));
    resolve({id: "first", body: {text: "First"}} as DraftInfo);
    await first;
    expect(compose.draft?.id).toBe(draftId);
});

test("a posting and its pending edits initialize the same form together", async () => {
    const draft = {id: "edits", body: {text: "Updated"}} as DraftInfo;
    const posting = {id: "post", body: {text: "Original"}} as PostingInfo;
    jest.mocked(Node.getDrafts).mockResolvedValueOnce([draft]);
    jest.mocked(Node.getPosting).mockResolvedValueOnce(posting);
    compose = reducer(compose, goToCompose(posting.id));
    const formId = compose.formId;
    await invokeSaga(collectSagas(sagas), {...composePostingLoad(), context});
    expect(compose).toMatchObject({posting, draft, draftId: draft.id, formId: formId + 1});
});

test("a late posting response leaves the prefilled form open", async () => {
    const requested = Promise.withResolvers<void>();
    const posting = Promise.withResolvers<PostingInfo>();
    jest.mocked(Node.getDrafts).mockResolvedValue([]);
    jest.mocked(Node.getPosting).mockImplementation(() => {
        requested.resolve();
        return posting.promise;
    });
    compose = reducer(compose, goToCompose("previous"));
    const loading = invokeSaga(collectSagas(sagas), Object.assign(composePostingLoad(), {context}));
    await requested.promise;
    compose = reducer(compose, goToCompose(null, null, "New text"));
    posting.resolve({id: "previous", body: {text: "Previous post"}} as PostingInfo);
    await loading;
    expect(compose.posting).toBeNull();
    expect(compose.sharedText).toBe("New text");
});
