import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import { PostingInfo } from "api";
import { ClientAction } from "state/action";
import { ClientState } from "state/state";
import { MenuItem } from "ui/control/dropdownmenu/dropdown-menu-types";
import PostingMenu from "ui/posting/PostingMenu";
import { MinimalStoryInfo } from "ui/types";
import { REL_CURRENT } from "util/rel-node-name";

const mockDispatch = jest.fn();
let mockConfirmDelete = false;
const mockState = {
    home: {owner: {name: "author"}, root: {location: "https://author", api: "https://author/moera/api"}},
    node: {owner: {name: "author"}, root: {location: "https://author", api: "https://author/moera/api"}, features: null},
    nodeCards: {cards: {}},
    tokens: {"https://author": {token: "token", permissions: ["other"]}},
    postings: {}
};

jest.mock("api", () => ({NodeName: jest.requireActual("api/node-name").NodeName}));
jest.mock("ui/browser", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("util/media-images", () => ({}));
jest.mock("react-redux", () => ({useSelector: (selector: (state: unknown) => unknown) => selector(mockState)}));
jest.mock("react-i18next", () => ({useTranslation: () => ({t: (key: string) => key})}));
jest.mock("state/settings/selectors", () => ({
    getSetting: (_state: ClientState, name: string) => name === "posting.delete.confirm" ? mockConfirmDelete : null
}));
jest.mock("ui/hook", () => ({useDispatcher: () => mockDispatch}));
jest.mock("ui/control", () => ({
    DropdownMenu: ({content}: {content: React.ReactNode}) => <>{content}</>,
    DropdownMenuItems: ({items}: {items: MenuItem[]}) => <>
        {items.map((item: MenuItem, index: number) => "title" in item && item.show
            ? <button key={index} type="button" onClick={item.onClick}>{item.title}</button>
            : null)}
    </>
}));

describe("posting menu", () => {
    let container: HTMLDivElement;
    let root: Root;
    let posting: PostingInfo;
    const story: MinimalStoryInfo = {id: "repost", publishedAt: 200, moment: 200};

    beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
    afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

    beforeEach(() => {
        mockConfirmDelete = false;
        mockState.nodeCards.cards = {};
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
        posting = {
            id: "post-1", revisionId: "revision-1", totalRevisions: 1, ownerName: "author", bodySrcHash: "hash",
            body: {text: "My post"}, heading: "My post", createdAt: 100, revisionCreatedAt: 100,
            feedReferences: [
                {feedName: "timeline", storyId: "original", publishedAt: 100, moment: 100},
                {feedName: "timeline", storyId: "repost", publishedAt: 200, moment: 200},
                {feedName: "timeline", storyId: "another-repost", publishedAt: 300, moment: 300}
            ]
        };
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    function renderMenu(feedName: string | null = "timeline", targetStory: MinimalStoryInfo | null = story) {
        act(() => root.render(<PostingMenu posting={posting} feedName={feedName} story={targetStory}/>));
    }

    function findButton(title: string) {
        return Array.from(container.querySelectorAll("button")).find(item => item.textContent === title);
    }

    function clickItem(title: string): ClientAction {
        const button = findButton(title);
        expect(button).toBeDefined();
        mockDispatch.mockClear();
        act(() => button!.click());
        expect(mockDispatch).toHaveBeenCalledTimes(1);
        return mockDispatch.mock.calls[0][0];
    }

    function clickDelete(feedName: string | null = "timeline", targetStory: MinimalStoryInfo | null = story): ClientAction {
        renderMenu(feedName, targetStory);
        return clickItem("delete");
    }

    function confirmAction(action: ClientAction, deleteAll = false) {
        expect(action.type).toBe("CONFIRM_BOX");
        if (action.type !== "CONFIRM_BOX" || typeof action.payload.attributes.onYes !== "function") {
            throw new Error("Expected a confirmation handler");
        }
        return action.payload.attributes.onYes(deleteAll);
    }

    test("does not prepare a node card for an own posting", () => {
        renderMenu();
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    test("prepares the remote author's card and confirms excluding their posts", () => {
        posting.receiverName = "remote-author_0";
        renderMenu();

        expect(mockDispatch).toHaveBeenCalledTimes(1);
        expect(mockDispatch.mock.calls[0][0]).toMatchObject({
            type: "NODE_CARD_PREPARE", payload: {nodeName: "remote-author_0"}
        });
        expect(findButton("allow-recommend")).toBeUndefined();
        expect(confirmAction(clickItem("dont-recommend"), true)).toMatchObject({
            type: "RECOMMENDATION_DONT", payload: {receiverName: "remote-author_0", deleteAll: true}
        });
    });

    test("allows recommendations for an excluded author", () => {
        posting.ownerName = "remote-author_0";
        mockState.nodeCards.cards = {
            "remote-author_0": {
                subscription: {subscription: null}, blocking: {blocked: null}, recommendations: {excluded: true}
            }
        };
        renderMenu();

        expect(findButton("dont-recommend")).toBeUndefined();
        expect(clickItem("allow-recommend")).toMatchObject({
            type: "RECOMMENDATION_ALLOW", payload: {receiverName: "remote-author_0"}
        });
    });

    test("deletes only the selected repost of an own posting when confirmation is disabled", () => {
        posting.feedReferences = posting.feedReferences!.slice(0, 2);

        expect(clickDelete()).toMatchObject({
            type: "STORY_DELETE",
            payload: {nodeName: REL_CURRENT, story, feedName: "timeline", postingId: "post-1"}
        });
    });

    test("preserves other copies of a remote posting when confirmation is disabled", () => {
        posting.ownerName = "remote-author";
        posting.receiverName = "remote-author";
        posting.receiverPostingId = "remote-post";

        expect(clickDelete()).toMatchObject({
            type: "STORY_DELETE",
            payload: {nodeName: REL_CURRENT, story, feedName: "timeline", postingId: "post-1"}
        });
    });

    test("requests posting deletion from news without confirmation when there is one timeline publication", () => {
        const newsStory = {id: "news-story", publishedAt: 400, moment: 400};
        posting.feedReferences = [
            {feedName: "timeline", storyId: "original", publishedAt: 100, moment: 100},
            {feedName: "news", storyId: "news-story", publishedAt: 400, moment: 400}
        ];

        expect(clickDelete("news", newsStory)).toMatchObject({
            type: "POSTING_DELETE",
            payload: {id: "post-1", nodeName: REL_CURRENT, feedName: "news", story: newsStory}
        });
    });

    test("deletes only the selected repost when the confirmation checkbox is left unchecked", () => {
        mockConfirmDelete = true;
        const action = clickDelete();

        expect(action).toMatchObject({payload: {attributes: {dontShowAgainBox: true}}});
        expect(confirmAction(action)).toMatchObject({
            type: "STORY_DELETE",
            payload: {nodeName: REL_CURRENT, story, feedName: "timeline", postingId: "post-1"}
        });
    });

    test.each(["timeline", "news", "explore"])(
        "keeps the selected %s story when deletion of all reposts is explicitly selected", (feedName: string) => {
            mockConfirmDelete = true;

            expect(confirmAction(clickDelete(feedName), true)).toMatchObject({
                type: "POSTING_DELETE", payload: {id: "post-1", nodeName: REL_CURRENT, feedName, story}
            });
        }
    );

    test.each([false, true])("deletes the last publication with confirmation set to %s", (confirmDelete: boolean) => {
        mockConfirmDelete = confirmDelete;
        posting.feedReferences = [{feedName: "timeline", storyId: "repost", publishedAt: 200, moment: 200}];

        const action = clickDelete();

        expect(confirmDelete ? confirmAction(action) : action).toMatchObject({
            type: "POSTING_DELETE", payload: {id: "post-1", nodeName: REL_CURRENT, feedName: "timeline", story}
        });
    });

    test.each([false, true])("deletes from the posting page with confirmation set to %s", (confirmDelete: boolean) => {
        mockConfirmDelete = confirmDelete;

        const action = clickDelete(null, null);

        if (confirmDelete) {
            expect(action).toMatchObject({payload: {attributes: {
                message: "delete-post-with-reposts", dontShowAgainBox: false
            }}});
        }
        expect(confirmDelete ? confirmAction(action) : action).toMatchObject({
            type: "POSTING_DELETE", payload: {id: "post-1", nodeName: REL_CURRENT, feedName: null, story: null}
        });
    });
});
