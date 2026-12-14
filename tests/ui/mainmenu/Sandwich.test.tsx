import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import Sandwich from "ui/mainmenu/sandwich/Sandwich";

jest.mock("ui/overlays/overlays", () => ({useOverlay: () => []}));
jest.mock("ui/control", () => ({CloseButton: () => null}));
jest.mock("ui/hook", () => jest.requireActual("ui/hook/parent-context"));
jest.mock("ui/mainmenu/sandwich/SandwichMenu", () => () => null);

let root: Root;
let portal: HTMLDivElement;
let drawer: HTMLElement;
let backdrop: HTMLElement;
const originalDir = document.documentElement.dir;
const originalOverlays = window.overlays;

beforeEach(() => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    Object.assign(window, {overlays: {isEmpty: () => true}});
    portal = document.createElement("div");
    portal.id = "modal-root";
    document.body.append(portal);
    root = createRoot(document.createElement("div"));
    act(() => root.render(<Sandwich/>));
    drawer = portal.querySelector(".offcanvas")!;
    backdrop = portal.querySelector(".offcanvas-backdrop")!;

    // jsdom has no layout. Supply the panel's resting bounds on each side of the viewport.
    jest.spyOn(drawer, "getBoundingClientRect").mockImplementation(() => {
        const visible = drawer.classList.contains("show") ? 320 : 0;
        const left = document.documentElement.dir === "rtl" ? window.innerWidth - visible : visible - 320;
        return new DOMRect(left, 0, 320, 640);
    });
});

afterEach(() => {
    act(() => root.unmount());
    portal.remove();
    document.documentElement.dir = originalDir;
    window.overlays = originalOverlays;
    Reflect.deleteProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT");
});

function touch(type: string, x: number, y = 200) {
    const point: Touch = {
        identifier: 1, target: document.body, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y,
        force: 1, radiusX: 1, radiusY: 1, rotationAngle: 0
    };
    const touches = type === "touchend" || type === "touchcancel" ? [] : [point];
    const event = new TouchEvent(type, {
        bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches: [point]
    });
    act(() => { document.body.dispatchEvent(event); });
}

test.each(["ltr", "rtl"])("the drawer follows the finger when opening and closing in %s", (dir: string) => {
    document.documentElement.dir = dir;
    const edge = dir === "ltr" ? 10 : window.innerWidth - 10;
    const sign = dir === "ltr" ? 1 : -1;

    touch("touchstart", edge);
    // The gesture recognizer discounts the first 3px as tap tolerance.
    touch("touchmove", edge + sign * 83);
    expect(drawer.style.transform).toBe(`translateX(${-sign * 75}%)`);
    expect(backdrop.style.opacity).toBe("0.125");
    touch("touchmove", edge + sign * 350);
    expect(drawer.style.transform).toBe("translateX(0%)");
    touch("touchmove", edge + sign * 163);
    expect(drawer.style.transform).toBe(`translateX(${-sign * 50}%)`);
    expect(backdrop.style.opacity).toBe("0.25");
    touch("touchend", edge + sign * 163);
    expect(drawer.classList.contains("show")).toBe(true);
    expect(drawer.style.transform).toBe("");

    const inside = edge + sign * 200;
    touch("touchstart", inside);
    touch("touchmove", inside - sign * 83);
    expect(drawer.style.transform).toBe(`translateX(${-sign * 25}%)`);
    expect(backdrop.style.opacity).toBe("0.375");
    touch("touchend", inside - sign * 83);
    expect(drawer.classList.contains("show")).toBe(false);
    expect(drawer.style.transform).toBe("");
});

test.each([
    ["touchend", 32],
    ["touchcancel", 170]
] as const)("the drawer settles back after %s at x=%i", (end: string, x: number) => {
    touch("touchstart", 10);
    touch("touchmove", x);
    expect(drawer.style.transform).not.toBe("");
    touch(end, x);
    expect(drawer.classList.contains("show")).toBe(false);
    expect(drawer.style.transform).toBe("");
    expect(backdrop.style.opacity).toBe("");
});

test.each([
    ["away from the edge", 200, 320, 200],
    ["during a vertical scroll", 10, 12, 320],
    ["over another overlay", 10, 120, 200]
] as const)("the drawer stays hidden %s", (scenario: string, fromX: number, toX: number, toY: number) => {
    if (scenario === "over another overlay") {
        window.overlays.isEmpty = () => false;
    }
    touch("touchstart", fromX);
    touch("touchmove", toX, toY);
    expect(drawer.style.transform).toBe("");
    touch("touchend", toX, toY);
    expect(drawer.classList.contains("show")).toBe(false);
});

test("pressing an arrow key leaves the drawer in place", () => {
    act(() => {
        document.body.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true}));
    });
    expect(drawer.style.transform).toBe("");
});
