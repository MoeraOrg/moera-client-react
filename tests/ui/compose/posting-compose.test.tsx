import { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { combineReducers, createStore } from 'redux';
import { Formik, FormikProps } from 'formik';

import { PostingInfo, SourceFormat } from "api";
import type { SharedTextType } from "api/android/types";
import { transform } from "location/compose";
import { LocationInfo } from "location/LocationInfo";
import composeReducer from "state/compose/reducer";
import { DraftPostingInfo, ExtDraftInfo } from "state/compose/state";
import linkPreviewsReducer from "state/linkpreviews/reducer";
import {
    areValuesEmpty, postingComposeLogic, PostingComposeProps, isPostingTextChanged, valuesToPostingText
} from "ui/compose/posting-compose";
import RichTextLinkPreviews from "ui/control/richtexteditor/RichTextLinkPreviews";

jest.mock("api", () => ({
    CLIENT_SETTINGS_PREFIX: "client.mercy.",
    NodeName: jest.requireActual("api/node-name").NodeName
}));
jest.mock("state/store-sagas", () => ({dispatch: jest.fn()}));
jest.mock("ui/browser", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("ui/control", () => ({}));
jest.mock("ui/hook", () => jest.requireActual("ui/hook/redux"));
jest.mock("state/home/selectors", () => {
    const context = {ownerNameOrUrl: "alice", homeOwnerNameOrUrl: "alice", searchName: "search"};
    return {getRelNodeNameContext: () => context};
});
jest.mock("state/settings/selectors", () => ({getSetting: () => 2}));
jest.mock("ui/entry/EntryLinkPreview", () => ({EntryLinkPreview: () => null}));
jest.mock("ui/entry/EntryLinkSelector", () => () => null);
jest.mock("ui/entry/LinkedPosting", () => () => null);
jest.mock("mime", () => ({getExtension: jest.fn(), getType: jest.fn()}));
jest.mock("ui/control/richtexteditor", () => ({
    ...jest.requireActual("ui/control/richtexteditor/rich-text-value"),
    ...jest.requireActual("ui/control/richtexteditor/RichTextLinkPreviews")
}));

const props: PostingComposeProps = {
    nodeName: "alice", homeOwnerName: "alice", postingId: null, posting: null, draft: null,
    avatarDefault: null, fullNameDefault: null, gender: null, ownerSourceUri: null,
    features: null, smileysEnabled: false, feedNames: ["timeline"], avatarShapeDefault: "circle",
    sharedSubject: null, sharedText: null, sharedTextType: null, sharedTextNoLinkPreviews: false,
    visibilityDefault: "public", commentsVisibilityDefault: "public",
    commentAdditionDefault: "signed", commentTrustDefault: "signed", commentsHideDefault: false,
    reactionsEnabledDefault: true, reactionsNegativeEnabledDefault: true,
    reactionsPositiveDefault: "", reactionsNegativeDefault: "*",
    reactionsVisibleDefault: true, reactionTotalsVisibleDefault: true,
    sharingsVisibleDefault: false, totalSharingsVisibleDefault: false, sourceFormatDefault: "plain-text"
};

describe("publication feeds", () => {
    test.each([
        {feedNames: ["favorites"]},
        {feedNames: ["timeline", "news"]},
        {feedNames: []}
    ])("publishes to the specified feeds $feedNames", ({feedNames}) => {
        const options = {...props, feedNames};
        const values = postingComposeLogic.mapPropsToValues(options);
        expect(valuesToPostingText(values, options).publications).toEqual(
            feedNames.map(feedName => ({feedName, publishAt: null, viewed: true, read: true}))
        );
    });

    test("editing an existing post leaves publications unchanged", () => {
        const options = {...props, postingId: "post", feedNames: ["favorites"]};
        const values = postingComposeLogic.mapPropsToValues(options);
        expect(valuesToPostingText(values, options).publications).toBeNull();
    });
});

describe("posting visibility", () => {
    const posting = {operations: {view: "subscribed"}} as DraftPostingInfo;
    const draft = {operations: {view: "signed"}} as ExtDraftInfo;

    test.each([
        {options: props, expected: "public"},
        {options: {...props, posting}, expected: "subscribed"},
        {options: {...props, posting, draft}, expected: "signed"}
    ])("uses $expected unless an audience is forced", ({options, expected}) => {
        expect(postingComposeLogic.mapPropsToValues(options).viewPrincipal).toBe(expected);
        expect(postingComposeLogic.mapPropsToValues({...options, viewPrincipal: "private"}).viewPrincipal)
            .toBe("private");
    });
});

describe("link previews on opening the composer", () => {
    const url = "https://example.org/story?a=1&b=2";
    const text = `Read ${url}`;
    const html = '<a href="https://example.org/story?a=1&amp;b=2">Read this</a>';
    const relatedLink = '<a href="https://example.org/related">Related</a>';

    beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
    afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

    test.each<[SourceFormat, SharedTextType, string, string, string]>([
        ["plain-text", "text", "", text, text],
        ["markdown", "text", "", text, text],
        ["html/visual", "text", "", text, "Read"],
        ["html/visual", "html", "", html, "Read this"],
        ["plain-text", "text", "&nolinkpreviews", text, text],
        ["html/visual", "html", "&nolinkpreviews=true", `${html} ${relatedLink}`, "Read this"]
    ])("handles initial and newly added links in %s with type=%s%s", async (
        sourceFormatDefault: SourceFormat, type: SharedTextType, flag: string, text: string, expectedBody: string
    ) => {
        const subject = "Read <b>this</b> & more";
        const query = new URLSearchParams({subject, text, type}).toString() + flag;
        const [navigation] = transform(new LocationInfo(), LocationInfo.fromUrl("/compose", query, null));
        const compose = composeReducer(undefined, navigation);
        const values = postingComposeLogic.mapPropsToValues({...props, ...compose, sourceFormatDefault});
        expect(values.subject).toBe(subject);
        expect(values.body.text).toContain(expectedBody);
        expect(values.bodyUrls).toContain(url);
        const store = createStore(combineReducers({linkPreviews: linkPreviewsReducer}));
        const root = createRoot(document.createElement("div"));
        const form = createRef<FormikProps<typeof values>>();
        try {
            await act(async () => root.render(
                <Provider store={store}>
                    <Formik initialValues={values} innerRef={form} onSubmit={() => {}}>
                        <RichTextLinkPreviews name="linkPreviews" urlsField="bodyUrls" nodeName="alice"/>
                    </Formik>
                </Provider>
            ));
            const loading = expect.objectContaining({loading: true});
            const initialRequests = flag === "" ? {[url]: loading} : {};
            expect(store.getState().linkPreviews).toEqual(initialRequests);

            const addedUrl = "https://example.org/another";
            await act(async () => {
                await form.current!.setFieldValue("bodyUrls", [...values.bodyUrls, addedUrl]);
            });
            expect(store.getState().linkPreviews).toEqual({...initialRequests, [addedUrl]: loading});
        } finally {
            act(() => root.unmount());
        }
    });

    test.each(["draft", "posting"])("keeps a dismissed preview hidden when opening a %s", (source: string) => {
        const values = postingComposeLogic.mapPropsToValues({...props, [source]: {bodySrc: {text}}});
        expect(values.linkPreviews.status[url]).toBe("deleted");
    });
});

test.each([true, false])("handles a subject-only post when subjectPresent is %s", (subjectPresent: boolean) => {
    const [navigation] = transform(new LocationInfo(), LocationInfo.fromUrl("/compose", "?subject=Just+a+title", null));
    const {sharedSubject, sharedText} = composeReducer(undefined, navigation);
    const values = postingComposeLogic.mapPropsToValues({...props, sharedSubject, sharedText});
    const features = {subjectPresent, sourceFormats: [], imageFormats: [], videoFormats: []};
    expect(values.body.text).toBe("");
    expect(areValuesEmpty(values, features)).toBe(!subjectPresent);
    const posting = valuesToPostingText(values, {...props, features});
    expect(JSON.parse(posting.bodySrc!).subject).toBe(subjectPresent ? "Just a title" : null);
});

describe("compose sharing permissions", () => {
    test.each<[boolean, boolean, string, string]>([
        [false, false, "private", "private"],
        [false, true, "private", "public"],
        [true, false, "public", "public"],
        [true, true, "public", "public"]
    ])("list %s, total %s produce permissions %s, %s", (
        list: boolean, total: boolean, viewSharings: string, viewTotalSharings: string
    ) => {
        const values = postingComposeLogic.mapPropsToValues({
            ...props, sharingsVisibleDefault: list, totalSharingsVisibleDefault: total
        });
        const text = valuesToPostingText(values, props);

        expect(text.operations).toMatchObject({viewSharings, viewTotalSharings});
    });

    test("draft permissions override the posting and account defaults", () => {
        const values = postingComposeLogic.mapPropsToValues({
            ...props,
            posting: {operations: {viewSharings: "public", viewTotalSharings: "public"}} as DraftPostingInfo,
            draft: {operations: {viewSharings: "private", viewTotalSharings: "public"}} as ExtDraftInfo
        });
        expect(values).toMatchObject({
            sharingsVisible: false, sharingsVisibleDefault: false,
            totalSharingsVisible: true, totalSharingsVisibleDefault: true
        });
    });

    test("posts with omitted sharing permissions keep public visibility", () => {
        const values = postingComposeLogic.mapPropsToValues({...props, posting: {} as DraftPostingInfo});
        expect(values).toMatchObject({sharingsVisible: true, totalSharingsVisible: true});
    });

    test("changing only sharing visibility is detected for draft saving", () => {
        const values = postingComposeLogic.mapPropsToValues(props);
        const text = valuesToPostingText(values, props);
        const posting = {...text, bodySrc: JSON.parse(text.bodySrc!)} as unknown as PostingInfo;

        expect(isPostingTextChanged(text, posting)).toBe(false);
        const changed = valuesToPostingText({...values, totalSharingsVisible: true}, props);
        expect(isPostingTextChanged(changed, posting)).toBe(true);
    });
});
