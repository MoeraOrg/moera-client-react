import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import hebrew from "i18n/locales/he/message.json";
import russian from "i18n/locales/ru/message.json";
import PostingCompose from "ui/compose/PostingCompose";
import SavedPage from "ui/feed/SavedPage";
import MainMenuSidebar from "ui/mainmenu/MainMenuSidebar";
import SandwichMenu from "ui/mainmenu/sandwich/SandwichMenu";
import { REL_HOME, RelNodeName } from "util/rel-node-name";

const rootLocation = {location: "https://me", api: "https://me/moera/api"};
const mockState = {
    home: {owner: {name: "me_0" as string | null}, root: rootLocation},
    node: {owner: {name: "me_0"}, root: rootLocation},
    nodeCards: {cards: {}}, tokens: {"https://me": {token: "token"}}, feeds: {},
    navigation: {page: "favorites"}
};
let mockMessages: typeof russian | typeof hebrew;

jest.mock("react-redux", () => ({useSelector: (selector: (state: unknown) => unknown) => selector(mockState)}));
jest.mock("react-i18next", () => ({useTranslation: () => ({
    t: (key: string) => key.split(".").reduce((value, name) => value[name], mockMessages as any)
})}));
jest.mock("api", () => ({NodeName: jest.requireActual("api/node-name").NodeName}));
jest.mock("i18n", () => ({tTitle: (s: string) => s}));
jest.mock("storage", () => ({}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/browser", () => ({urlWithBackHref: (url: string) => url}));
jest.mock("ui/hook", () => ({useDispatcher: jest.fn, useParent: () => ({}), useIsTinyScreen: () => false}));
jest.mock("ui/control", () => ({
    OnlyDesktop: ({children}: {children: React.ReactNode}) => children,
    OnlyMobile: ({children}: {children: React.ReactNode}) => children,
    Avatar: () => null,
    Button: jest.requireActual("ui/control/Button").Button,
    Loading: () => null,
    UnderlinedTabs: jest.requireActual("ui/control/UnderlinedTabs").UnderlinedTabs
}));
jest.mock("ui/navigation/Jump", () => (
    {children, href, nodeName, className}: React.PropsWithChildren<{
        href: string, nodeName?: RelNodeName, className?: string
    }>
) => <a href={href} data-node={nodeName?.toString()} className={className}>{children}</a>);
jest.mock("ui/twemoji/Twemoji", () => () => null);
jest.mock("ui/mainmenu/scroll-shadow", () => ({useScrollShadow: () => ({shadow: false})}));
jest.mock("ui/mainmenu/BottomMenu", () => () => null);
jest.mock("ui/compose/PostingCompose", () => jest.fn(() => null));
jest.mock("ui/feed/FeedPage", () => jest.requireActual("ui/feed/nocontent/FeedNoContent").default);
jest.mock("util/media-images", () => ({}));

let container: HTMLDivElement;
let root: Root;
beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

beforeEach(() => {
    mockState.home.owner.name = "me_0";
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

describe.each(["ltr", "rtl"])("private feed navigation in %s", direction => {
    beforeEach(() => {
        container.dir = direction;
        mockMessages = direction === "rtl" ? hebrew : russian;
    });

    test.each(["favorites", "read-later"] as const)("opens a private note in %s on demand", async feedName => {
        mockState.navigation.page = feedName;
        act(() => root.render(<SavedPage feedName={feedName}/>));

        const button = container.querySelector<HTMLButtonElement>(".composer-placeholder button");
        expect(button?.textContent).toContain(mockMessages["write-note"]);
        expect(PostingCompose).not.toHaveBeenCalled();
        await act(async () => button!.click());

        expect(container.querySelector(".composer-placeholder")).toBeNull();
        expect(jest.mocked(PostingCompose).mock.lastCall?.[0]).toMatchObject({
            feedNames: [feedName], viewPrincipal: "private", hideInfo: true, hideAdvancedOptions: true
        });
    });

    test.each(["favorites", "read-later"] as const)("links to both home feeds and selects %s", feedName => {
        mockState.navigation.page = feedName;
        act(() => root.render(<><SavedPage feedName={feedName}/><SandwichMenu/></>));

        for (const name of ["favorites", "read-later"] as const) {
            for (const menu of ["#main-menu-sidebar", ".sandwich-menu"]) {
                const link = container.querySelector(`${menu} a[href="/${name}"]`);
                expect(link?.getAttribute("data-node")).toBe(REL_HOME.toString());
                expect(link?.textContent).toContain(mockMessages["feed-title"][name]);
                expect(link?.querySelector("svg")?.classList.contains("directional-icon")).toBe(false);
            }
        }
        const other = feedName === "favorites" ? "read-later" : "favorites";
        const instructions = feedName === "favorites" ? "choose-add-favorites" : "choose-read-later";
        expect(container.querySelector(".mobile-back .content")?.textContent).toBe(mockMessages.saved);
        expect(container.querySelector("#main-menu-sidebar .active")?.getAttribute("href")).toBe("/" + feedName);
        expect(container.querySelector(".tab.active")?.textContent).toBe(mockMessages["feed-title"][feedName]);
        expect(container.querySelector("a.tab")?.getAttribute("href")).toBe("/" + other);
        expect(container.querySelector(".feed-no-content .caption")?.textContent).toBe(mockMessages["nothing-saved"]);
        expect(container.querySelector(".instructions")?.textContent).toBe(mockMessages[instructions]);
    });

    test("hides both feeds from guests", () => {
        mockState.home.owner.name = null;
        act(() => root.render(<><MainMenuSidebar/><SandwichMenu/></>));
        expect(container.querySelector('a[href="/favorites"], a[href="/read-later"]')).toBeNull();
    });
});
