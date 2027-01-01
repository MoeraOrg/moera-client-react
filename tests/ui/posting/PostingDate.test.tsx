import type { PropsWithChildren } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Provider } from 'react-redux';
import { createStore } from 'redux';

import { PostingInfo } from "api";
import PostingDate from "ui/posting/PostingDate";

jest.mock("react-i18next", () => ({useTranslation: () => ({t: (key: string) => key, i18n: {language: "en"}})}));
jest.mock("i18n", () => ({}));
jest.mock("state/settings/selectors", () => ({getSetting: () => false}));
jest.mock("ui/browser", () => ({}));
jest.mock("ui/navigation/Jump", () => ({children}: PropsWithChildren) => children);
jest.mock("util/media-images", () => ({}));

const store = createStore(() => ({}));
const originalCreatedAt = Date.parse("2024-04-30T22:00:00Z") / 1000;
const originalPublishedAt = Date.parse("2024-05-01T10:00:00Z") / 1000;
const originalEditedAt = Date.parse("2024-05-03T14:00:00Z") / 1000;
const repostedAt = Date.parse("2024-05-03T14:10:00Z") / 1000;

const repost: PostingInfo = {
    id: "repost",
    revisionId: "local-revision",
    totalRevisions: 1,
    receiverName: "alice_0",
    receiverPostingId: "original",
    ownerName: "alice_0",
    body: {text: "Post"},
    bodySrcHash: "",
    heading: "Post",
    createdAt: repostedAt,
    editedAt: repostedAt,
    earliestPublishedAt: repostedAt,
    revisionCreatedAt: repostedAt,
    receiverCreatedAt: originalCreatedAt,
    receiverPublishedAt: originalPublishedAt,
    receiverEditedAt: originalEditedAt
};

function renderEditDate(posting: PostingInfo): Date | null {
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(<Provider store={store}><PostingDate posting={posting}/></Provider>);
    const time = container.querySelector<HTMLTimeElement>("time.date");
    return time != null ? new Date(time.dateTime) : null;
}

test("shows the original edit date on a repost with a single downloaded revision", () => {
    expect(renderEditDate(repost)).toEqual(new Date("2024-05-03T14:00:00Z"));
});

test("uses the original creation date when the original publication date is unavailable", () => {
    expect(renderEditDate({...repost, receiverPublishedAt: null})).toEqual(new Date("2024-05-03T14:00:00Z"));
});

test("hides edits made in the first 20 minutes after the original publication", () => {
    expect(renderEditDate({...repost, receiverEditedAt: originalPublishedAt + 10 * 60})).toBeNull();
});

test("hides the edit date on a repost of an unedited post with delayed publication", () => {
    expect(renderEditDate({...repost, receiverEditedAt: originalCreatedAt})).toBeNull();
});
