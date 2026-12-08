import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { combineReducers, legacy_createStore } from 'redux';

import instantsReducer from "state/instants/reducer";
import InstantButton from "ui/instant/InstantButton";
import { OverlaysManager } from "ui/overlays/overlays";

jest.mock("ui/browser", () => ({disableBodyScroll: () => {}, enableBodyScroll: () => {}}));
jest.mock("ui/control", () => jest.requireActual("ui/control/popover-context"));
jest.mock("ui/hook", () => ({...jest.requireActual("ui/hook/parent-context"), ...jest.requireActual("ui/hook/redux")}));
jest.mock("ui/instant/InstantBell", () => ({onClick}: {onClick: () => void}) => <button onClick={onClick}/>);
jest.mock("ui/instant/InstantsPopover", () => () => null);

describe("notification menu positioning", () => {
    beforeAll(() => {
        Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
        window.overlays = new OverlaysManager();
    });

    afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

    test("positions the mounted menu again after the trigger moves or the document direction changes", async () => {
        const previousDirection = document.documentElement.dir;
        document.documentElement.dir = "ltr";
        const container = document.createElement("div");
        const portal = document.createElement("div");
        portal.id = "modal-root";
        const stylesheet = document.createElement("style");
        // jsdom does not resolve the inherited direction from the document's dir attribute.
        stylesheet.textContent = ":root[dir=rtl] .instant-popover { direction: rtl; }";
        document.head.appendChild(stylesheet);
        document.body.append(container, portal);

        const root = createRoot(container);
        const store = legacy_createStore(combineReducers({instants: instantsReducer}));
        jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
            return this.classList.contains("instant-popover") ? 120 : 0;
        });

        try {
            await act(async () => root.render(<Provider store={store}><InstantButton/></Provider>));
            const bell = container.querySelector("button")!;
            const triggerRect = jest.spyOn(bell.parentElement!, "getBoundingClientRect")
                .mockReturnValue(new DOMRect(300, 30, 32, 24));

            await act(async () => bell.click());
            const menu = portal.querySelector<HTMLElement>(".instant-popover.show")!;
            expect(menu.style.transform).toBe("translate(212px, 69px)");

            await act(async () => bell.click());
            triggerRect.mockReturnValue(new DOMRect(250, 60, 32, 24));
            await act(async () => bell.click());
            expect(portal.querySelector(".instant-popover.show")).toBe(menu);
            expect(menu.style.transform).toBe("translate(162px, 99px)");

            await act(async () => bell.click());
            document.documentElement.dir = "rtl";
            await act(async () => bell.click());
            expect(menu.style.transform).toBe("translate(250px, 99px)");

            await act(async () => bell.click());
            document.documentElement.dir = "ltr";
            await act(async () => bell.click());
            expect(menu.style.transform).toBe("translate(162px, 99px)");
        } finally {
            act(() => root.unmount());
            container.remove();
            portal.remove();
            stylesheet.remove();
            document.documentElement.dir = previousDirection;
            jest.restoreAllMocks();
        }
    });
});
