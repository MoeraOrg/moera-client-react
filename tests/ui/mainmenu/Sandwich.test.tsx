import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { useDrag } from '@use-gesture/react';

import Sandwich from "ui/mainmenu/sandwich/Sandwich";

jest.mock("@use-gesture/react", () => ({useDrag: jest.fn()}));
jest.mock("ui/overlays/overlays", () => ({useOverlay: () => []}));
jest.mock("ui/control", () => ({CloseButton: () => null}));
jest.mock("ui/hook", () => jest.requireActual("ui/hook/parent-context"));
jest.mock("ui/mainmenu/sandwich/SandwichMenu", () => () => null);

test.each(["ltr", "rtl"])("drawer opens and closes with mirrored swipes in %s", dir => {
    const oldDir = document.documentElement.dir;
    const oldOverlays = window.overlays;
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    document.documentElement.dir = dir;
    Object.assign(window, {overlays: {isEmpty: () => true}});

    const portal = document.createElement("div");
    portal.id = "modal-root";
    document.body.append(portal);
    const root = createRoot(document.createElement("div"));

    const swipe = (startX: number, deltaX: number) => {
        const onDrag = jest.mocked(useDrag).mock.lastCall![0];
        const cancel = jest.fn();
        const state = {
            initial: [startX, 0], movement: [0, 0], tap: false, elapsedTime: 100, cancel
        } as Parameters<typeof onDrag>[0];
        act(() => {
            onDrag({...state, first: true, last: false});
            if (cancel.mock.calls.length === 0) {
                onDrag({...state, first: false, last: true, movement: [deltaX, 0]});
            }
        });
    };

    try {
        act(() => root.render(<Sandwich/>));
        const drawer = portal.querySelector(".offcanvas")!;
        const ltr = dir === "ltr";
        const edgeX = ltr ? 10 : window.innerWidth - 10;
        const openDelta = ltr ? 80 : -80;

        swipe(window.innerWidth / 2, openDelta);
        expect(drawer.classList.contains("show")).toBe(false);

        swipe(edgeX, openDelta);
        expect(drawer.classList.contains("show")).toBe(true);

        swipe(edgeX + openDelta, -openDelta);
        expect(drawer.classList.contains("show")).toBe(false);
    } finally {
        act(() => root.unmount());
        portal.remove();
        document.documentElement.dir = oldDir;
        window.overlays = oldOverlays;
        Reflect.deleteProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT");
    }
});
