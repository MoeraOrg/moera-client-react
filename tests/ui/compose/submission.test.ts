import { act, createElement, createRef, useImperativeHandle } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { FormikProps, useFormikContext, withFormik } from 'formik';

import { DraftInfo, PrivateMediaFileInfo } from "api";
import { fetcher } from "api/fetcher";
import { ClientAction } from "state/action";
import { ActionContext, WithContext } from "state/action-types";
import { composeDraftLoaded, composeDraftSaved } from "state/compose/actions";
import composeReducer from "state/compose/reducer";
import composeSagas from "state/compose/sagas";
import { DraftPostingInfo } from "state/compose/state";
import { commentDraftSaved, commentRepliedToSet, commentsReceiverSwitched } from "state/detailedposting/actions";
import detailedReducer from "state/detailedposting/reducer";
import detailedSagas from "state/detailedposting/sagas";
import { goToCompose } from "state/navigation/actions";
import { collectSagas, invokeSaga } from "state/saga";
import { ClientState } from "state/state";
import { dispatch, select } from "state/store-sagas";
import { commentComposeLogic, CommentComposeProps, CommentComposeValues } from "ui/comment/compose/comment-compose";
import { useCommentDraftSaver } from "ui/comment/compose/comment-draft-saver";
import ComposeDraftSaver from "ui/compose/drafts/ComposeDraftSaver";
import { postingComposeLogic, PostingComposeProps, PostingComposeValues } from "ui/compose/posting-compose";
import { RichTextValue } from "ui/control/richtexteditor";
import { MediaWithCaption } from "util/media-with-caption";

jest.mock("react-redux", () => ({
    useSelector: (selector: (state: ClientState) => unknown) => jest.requireMock("state/store-sagas").select(selector)
}));
jest.mock("api", () => ({
    ...jest.requireActual("api/error"),
    Node: jest.requireActual("api/node/api-sagas"),
    ANONYMOUS_NODE_NAME: "anonymous"
}));
jest.mock("api/fetcher", () => ({fetcher: jest.fn()}));
jest.mock("api/node/safe", () => ({}));
jest.mock("storage", () => ({}));
jest.mock("state/node/selectors", () => ({
    getNodeFeatures: () => null, getOwnerName: () => "alice_0",
    getNodeRootLocation: () => "https://alice.example", getToken: () => "token"
}));
jest.mock("state/detailedposting/selectors", () => ({
    getCommentComposerRepliedToId: (state: ClientState) => state.detailedPosting.compose.repliedToId,
    getCommentsState: (state: ClientState) => state.detailedPosting.comments
}));
jest.mock("state/home/selectors", () => ({
    getHomeOwnerName: () => "alice_0", getHomeOwnerFullName: () => null, getHomeOwnerSourceUri: () => null,
    getHomeOwnerGender: () => null, isConnectedToHome: () => true
}));
jest.mock("state/settings/selectors", () => ({getSetting: (_state: ClientState, name: string) =>
    name === "comment.body-src-format.default" ? "plain-text" : false
}));
jest.mock("state/init-barriers", () => ({}));
jest.mock("state/mediaupload/media-upload", () => ({}));
jest.mock("state/naming/sagas", () => ({}));
jest.mock("state/postings/sagas", () => ({}));
jest.mock("state/remotemedia/sagas", () => ({}));
jest.mock("state/drafts/sagas", () => ({}));
jest.mock("state/activityreactions/sagas", () => ({}));
jest.mock("state/blockedoperations/sagas", () => ({}));
jest.mock("state/subscriptions/sagas", () => ({}));
jest.mock("state/store-sagas", () => ({dispatch: jest.fn(), select: jest.fn()}));
jest.mock("ui/browser", () => ({}));
jest.mock("ui/hook", () => ({
    ...jest.requireActual("ui/hook/misc"),
    useDispatcher: () => jest.requireMock("state/store-sagas").dispatch
}));
jest.mock("ui/material-symbols", () => ({Icon: () => null}));
jest.mock("ui/control", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("mime", () => ({getExtension: jest.fn(), getType: jest.fn()}));
jest.mock("ui/control/richtexteditor", () => ({
    ...jest.requireActual("ui/control/richtexteditor/rich-text-value"),
    bodyToLinkPreviews: () => [{previews: [], media: [], status: {}}, [], []]
}));

const props = {
    nodeName: "alice_0", homeOwnerName: "alice_0", ownerName: "alice_0", receiverPostingId: "post", formId: 0,
    postingId: null, comment: null, sharedText: "Hello", sourceFormatDefault: "plain-text", connectedToHome: true,
    visibilityDefault: "public", reactionsEnabledDefault: true, feedNames: ["timeline"] as readonly string[]
} as PostingComposeProps & CommentComposeProps;

type Values = PostingComposeValues | CommentComposeValues;
type Composer = "posting" | "comment";
const form = createRef<FormikProps<Values>>();
let root: Root;
let compose: ClientState["compose"];
let detailedPosting: ClientState["detailedPosting"];

beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

beforeEach(() => {
    jest.useFakeTimers();
    root = createRoot(document.createElement("div"));
    compose = composeReducer(undefined, goToCompose());
    detailedPosting = detailedReducer(undefined,
        commentsReceiverSwitched("alice_0", null, null, "post") as WithContext<ClientAction>);
    const node = {root: {api: "https://alice.example/moera/api"}};
    (select as jest.Mock).mockImplementation(selector => selector({compose, detailedPosting, node}));
    jest.mocked(dispatch).mockImplementation((action: ClientAction) => {
        compose = composeReducer(compose, action);
        detailedPosting = detailedReducer(detailedPosting, action as WithContext<ClientAction>);
    });
});

afterEach(() => {
    act(() => root.unmount());
    jest.useRealTimers();
});

function useFormRef() {
    const context = useFormikContext<Values>();
    useImperativeHandle(form, () => context);
}

const PostingForm = withFormik(postingComposeLogic)(function PostingFields({feedNames, viewPrincipal}) {
    useFormRef();
    return createElement(ComposeDraftSaver, {feedNames, viewPrincipal});
});

const CommentForm = withFormik(commentComposeLogic)(function CommentFields() {
    useFormRef();
    useCommentDraftSaver(null);
    return null;
});

function renderForm(kind: Composer, postingProps: Partial<PostingComposeProps> = {}) {
    act(() => root.render(kind === "posting"
        ? createElement(PostingForm, {...props, draft: compose.draft, ...postingProps})
        : createElement(CommentForm, {
            ...props, draft: detailedPosting.compose.draft, repliedToId: detailedPosting.compose.repliedToId
        })
    ));
}

const currentKey = () => form.current!.values.idempotencyKey;

async function edit(field: string, value: unknown) {
    await act(async () => {
        await form.current!.setFieldValue(field, value);
    });
}

async function submit() {
    const key = currentKey();
    await act(async () => form.current!.submitForm());
    const [action] = jest.mocked(dispatch).mock.calls.at(-1)!;
    if (action.type !== "COMPOSE_POST" && action.type !== "COMMENT_POST") {
        throw new Error(`Unexpected submission action: ${action.type}`);
    }
    expect(action).toMatchObject({payload: {idempotencyKey: key}});
    return action;
}

function withMedia(uncompressed: boolean, caption = "caption", id = "image") {
    const media = new MediaWithCaption({id, uncompressed} as PrivateMediaFileInfo, undefined, undefined, {
        mediaId: id, captionSrc: {text: caption}, captionSrcFormat: "plain-text"
    });
    return new RichTextValue("Hello", "plain-text", [media]);
}

test("editing a Markdown post preserves its format without changing the plain text default", async () => {
    const posting = {id: "post", bodySrc: {text: "Hello"}, bodySrcFormat: "markdown"} as DraftPostingInfo;
    renderForm("posting", {postingId: posting.id, posting});
    await edit("body", new RichTextValue("Edited", "markdown"));

    expect(await submit()).toMatchObject({
        payload: {postingText: {bodySrcFormat: "markdown"}, postingSourceText: {bodySrcFormat: "markdown"}}
    });
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({type: "SETTINGS_UPDATE"}));
});

test("a public draft opened as a private note stays private on autosave and submission", async () => {
    dispatch(composeDraftLoaded({
        id: "draft", body: {text: "Hello"}, bodySrc: {text: "Hello"}, bodySrcFormat: "plain-text",
        operations: {view: "public"}
    } as DraftInfo));
    renderForm("posting", {feedNames: ["favorites"], viewPrincipal: "private"});
    expect(form.current!.values).toMatchObject({viewPrincipal: "private"});

    await edit("viewPrincipal", "public");
    await edit("body", new RichTextValue("Edited", "plain-text"));
    act(() => { jest.advanceTimersByTime(1500); });
    const operations = {view: "private"};
    expect(jest.mocked(dispatch).mock.calls.at(-1)?.[0]).toMatchObject({
        type: "COMPOSE_DRAFT_SAVE", payload: {draftText: {operations}}
    });
    expect(await submit()).toMatchObject({
        payload: {postingText: {operations}, postingSourceText: {operations}}
    });
});

test("changing publication feeds keeps the scheduled post but rotates its submission key", async () => {
    const feedNames = ["favorites", "timeline"];
    renderForm("posting", {feedNames});
    const publishAt = 1893456000;
    await edit("body", new RichTextValue("Scheduled", "plain-text"));
    await edit("publishAt", new Date(publishAt * 1000));
    const key = currentKey();
    const publications = feedNames.map(feedName => ({feedName, publishAt, viewed: true, read: true}));
    expect(await submit()).toMatchObject({
        payload: {postingText: {publications}, postingSourceText: {publications}}
    });
    renderForm("posting", {feedNames: [...feedNames]});
    expect(currentKey()).toBe(key);
    renderForm("posting", {feedNames: ["favorites"]});
    expect(currentKey()).not.toBe(key);
    expect(form.current!.values.body.text).toBe("Scheduled");
    expect(await submit()).toMatchObject({
        payload: {postingText: {publications: [publications[0]]}, postingSourceText: {publications: [publications[0]]}}
    });
});

test.each([
    ["/postings", "posting", false],
    ["/nodes/alice_0/postings", "posting", true],
    ["/postings/post/comments", "comment", false],
    ["/nodes/alice_0/postings/post/comments", "comment", true]
] as const)("resending after a timeout and draft autosave reuses the Formik key at %s",
    async (path: string, kind: Composer, uncompressed: boolean) => {
        const context = {ownerNameOrUrl: "alice_0", homeOwnerNameOrUrl: "alice_0"} as ActionContext;
        const handlers = collectSagas(composeSagas, detailedSagas);
        const send = jest.mocked(fetcher);
        send.mockRejectedValue(new DOMException("Timeout", "TimeoutError"));

        renderForm(kind);
        const key = currentKey();
        expect(key).toBeTruthy();
        await edit("body", withMedia(uncompressed));
        expect(currentKey()).toBe(key);
        act(() => { jest.advanceTimersByTime(1500); });
        expect(dispatch).toHaveBeenCalledTimes(1);
        const [save] = jest.mocked(dispatch).mock.calls[0];
        expect(save.type).toBe(kind === "posting" ? "COMPOSE_DRAFT_SAVE" : "COMMENT_DRAFT_SAVE");
        expect(save).not.toHaveProperty("payload.draftText.idempotencyKey");

        await invokeSaga(handlers, {...await submit(), context});
        expect(compose.beingPosted).toBe(false);
        expect(detailedPosting.compose.beingPosted).toBe(false);
        const draft = {id: "draft", body: {text: "Hello"}} as DraftInfo;
        dispatch(kind === "posting"
            ? composeDraftSaved(null, draft)
            : commentDraftSaved("alice_0", "post", null, draft, 0)
        );
        renderForm(kind);
        await invokeSaga(handlers, {...await submit(), context});
        const url = "https://alice.example/moera/api" + path;
        expect(send.mock.calls.map(([target, options]: Parameters<typeof fetcher>) =>
            [target, new Headers(options.headers).get("Idempotency-Key")]
        )).toEqual([[url, key], [url, key]]);
        expect(send.mock.calls[0][1].body).not.toContain("idempotencyKey");
    });

test.each(["posting", "comment"] as const)("%s rotates its key only on the first edit after submission", async (
    kind: Composer
) => {
    renderForm(kind);
    const first = currentKey();
    await edit("body", new RichTextValue("O", "plain-text"));
    await edit("body", new RichTextValue("One", "plain-text"));
    act(() => { jest.advanceTimersByTime(1500); });
    expect(currentKey()).toBe(first);
    await submit();
    await edit("body", new RichTextValue("One", "plain-text"));
    expect(currentKey()).toBe(first);
    await edit("body", new RichTextValue("Two", "plain-text"));
    const second = currentKey();
    expect(second).not.toBe(first);
    await edit("body", new RichTextValue("Three", "plain-text"));
    expect(currentKey()).toBe(second);
    await submit();
    expect(currentKey()).toBe(second);
    await edit("body", new RichTextValue("One", "plain-text"));
    expect(currentKey()).not.toBe(first);
    expect(currentKey()).not.toBe(second);
});

test("reverting an edit after submission keeps the new key without saving an unchanged draft", async () => {
    renderForm("posting");
    const initial = currentKey();
    await submit();
    await edit("viewPrincipal", "private");
    const edited = currentKey();
    expect(edited).not.toBe(initial);
    await edit("viewPrincipal", "public");
    expect(currentKey()).toBe(edited);
    act(() => { jest.advanceTimersByTime(2000); });
    expect(dispatch).toHaveBeenCalledTimes(1);
});

test("editing a submitted comment resumes autosave without replacing the new key", async () => {
    renderForm("comment");
    await edit("body", new RichTextValue("One", "plain-text"));
    await submit();
    await edit("body", new RichTextValue("Two", "plain-text"));
    const key = currentKey();
    act(() => { jest.advanceTimersByTime(2000); });
    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({type: "COMMENT_DRAFT_SAVE"}));
    expect(currentKey()).toBe(key);
});

test("compression status keeps the posting key, while captions, attachments and visibility change it", async () => {
    renderForm("posting");
    await edit("body", withMedia(true));
    await submit();
    const first = currentKey();
    await edit("body", withMedia(false));
    expect(currentKey()).toBe(first);
    await edit("body", withMedia(false, "edited"));
    const edited = currentKey();
    expect(edited).not.toBe(first);
    await submit();
    await edit("body", withMedia(false, "edited", "other"));
    const replaced = currentKey();
    expect(replaced).not.toBe(edited);
    await submit();
    await edit("viewPrincipal", "private");
    expect(currentKey()).not.toBe(replaced);
});

test("changing only the reply target starts a new comment submission", async () => {
    renderForm("comment");
    await edit("body", new RichTextValue("Hello", "plain-text"));
    await submit();
    const first = currentKey();
    dispatch(commentRepliedToSet("other", "bob_0", null, null, ""));
    renderForm("comment");
    expect(currentKey()).not.toBe(first);
    expect(await submit()).toMatchObject({payload: {commentText: {repliedToId: "other"}}});
});

test.each(["posting", "comment"] as const)("resetting the %s form starts a new key", (kind: Composer) => {
    renderForm(kind);
    const initial = currentKey();
    const logic = kind === "posting" ? postingComposeLogic : commentComposeLogic;
    act(() => form.current!.resetForm({values: logic.mapPropsToValues(props)}));
    expect(currentKey()).not.toBe(initial);
    act(() => { jest.advanceTimersByTime(2000); });
    expect(dispatch).not.toHaveBeenCalled();
});
