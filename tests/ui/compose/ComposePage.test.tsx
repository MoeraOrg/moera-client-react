import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { getSetting } from "state/settings/selectors";
import ComposePage from "ui/compose/ComposePage";
import PostingCompose from "ui/compose/PostingCompose";

jest.mock("react-redux", () => ({useSelector: (selector: (state: unknown) => unknown) => selector({compose: {}})}));
jest.mock("react-i18next", () => ({useTranslation: () => ({t: (key: string) => key})}));
jest.mock("state/compose/selectors", () => ({getComposePostingId: () => null}));
jest.mock("state/settings/selectors", () => ({getSetting: jest.fn()}));
jest.mock("ui/control", () => ({Loading: () => null}));
jest.mock("ui/page/Page", () => ({Page: ({children}: React.PropsWithChildren) => children}));
jest.mock("ui/page/MobileBack", () => () => null);
jest.mock("ui/page/DesktopBack", () => () => null);
jest.mock("ui/feed/feeds", () => ({useHomeNews: () => "/news"}));
jest.mock("ui/mainmenu/MainMenuSidebar", () => () => null);
jest.mock("ui/compose/PostingCompose", () => jest.fn(() => null));

beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

test.each<[boolean, string[]]>([
    [false, ["timeline"]],
    [true, ["timeline", "news"]]
])("ComposePage passes publication feeds with news enabled = %s", async (enabled, feedNames) => {
    jest.mocked(getSetting).mockImplementation((state, name) => name === "posting.feed.news.enabled" && enabled);
    const root = createRoot(document.createElement("div"));
    try {
        await act(async () => root.render(<ComposePage/>));
        expect(jest.mocked(PostingCompose).mock.lastCall?.[0].feedNames).toEqual(feedNames);
    } finally {
        act(() => root.unmount());
    }
});
