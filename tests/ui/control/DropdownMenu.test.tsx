import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import { DropdownMenu } from "ui/control/dropdownmenu/DropdownMenu";
import { OverlaysManager } from "ui/overlays/overlays";

jest.mock("react-i18next", () => ({useTranslation: () => ({t: (key: string) => key})}));
jest.mock("ui/browser", () => ({disableBodyScroll: () => {}, enableBodyScroll: () => {}}));
jest.mock("ui/hook", () => ({
    ...jest.requireActual("ui/hook/button-popper"),
    ...jest.requireActual("ui/hook/parent-context")
}));
jest.mock("ui/navigation/Jump", () => ({}));

describe("DropdownMenu direction", () => {
    let container: HTMLDivElement;
    let portal: HTMLDivElement;
    let root: Root;
    let stylesheet: HTMLStyleElement;

    beforeAll(() => {
        Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
        window.overlays = new OverlaysManager();

        // jsdom does not include the browser's default styles for the dir attribute.
        stylesheet = document.createElement("style");
        stylesheet.textContent = "[dir='rtl'] > .menu, .dropdown-menu[dir='rtl'] { direction: rtl; }";
        document.head.appendChild(stylesheet);
    });

    afterAll(() => {
        stylesheet.remove();
        Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false});
    });

    beforeEach(() => {
        container = document.createElement("div");
        portal = document.createElement("div");
        portal.dir = "ltr";
        document.body.append(container, portal);
        root = createRoot(container);

        jest.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(640);
        jest.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(480);
        jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function(this: HTMLElement) {
            return this.classList.contains("dropdown-menu") ? 120 : 0;
        });
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        portal.remove();
        jest.restoreAllMocks();
    });

    async function openMenu(direction: string) {
        container.dir = direction;
        await act(async () => root.render(
            <DropdownMenu content={<span className="dropdown-item">Action</span>} menuContainer={portal}>
                Options
            </DropdownMenu>
        ));
        const button = container.querySelector("button")!;
        jest.spyOn(button, "getBoundingClientRect").mockReturnValue(new DOMRect(200, 120, 32, 24));
        await act(async () => button.click());
        return portal.querySelector<HTMLElement>(".dropdown-menu")!;
    }

    test("aligns a portaled menu with the RTL trigger's inline end", async () => {
        const menu = await openMenu("rtl");

        expect(menu.style.transform).toBe("translate(200px, 144px)");
        expect(menu.dir).toBe("rtl");
    });

    test("repositions an open menu when the trigger direction changes", async () => {
        const menu = await openMenu("ltr");
        expect(menu.style.transform).toBe("translate(112px, 144px)");

        await act(async () => {
            container.dir = "rtl";
        });

        expect(menu.style.transform).toBe("translate(200px, 144px)");
        expect(menu.dir).toBe("rtl");
    });
});
