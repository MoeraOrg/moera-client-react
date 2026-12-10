import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import Lightbox from "ui/lightbox/Lightbox";
import type { LightboxSource } from "ui/lightbox/lightbox-source";

jest.mock("ui/control", () => ({
    Loading: () => null,
    VideoPlayer: ({className}: {className: string}) => (
        <div className={className}>
            <video/>
            <div className="media-controls"><div className="media-slider__track"/></div>
        </div>
    )
}));
jest.mock("ui/hook/media-query", () => ({useIsTinyScreen: () => false}));
jest.mock("ui/hook", () => ({
    ...jest.requireActual("ui/hook/focus-trap"),
    ...jest.requireActual("ui/hook/managed-timeout"),
    ...jest.requireActual("ui/hook/parent-context"),
    ...jest.requireActual("ui/hook/size")
}));
jest.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: {dir: () => globalThis.document.documentElement.dir || "ltr"}
    })
}));

const images: LightboxSource[] = ["first.jpg", "second.jpg", "third.jpg"].map(url => ({
    type: "image", url, previewUrl: undefined, width: 600, height: 400
}));

function Gallery({start = 1, sources = images}: {start?: number; sources?: LightboxSource[]}) {
    const [index, setIndex] = useState(start);
    return (
        <Lightbox
            mainSrc={sources[index]} prevSrc={sources[index - 1]} nextSrc={sources[index + 1]}
            onMovePrev={() => setIndex(index - 1)} onMoveNext={() => setIndex(index + 1)}
            controls={[]} toolbarButtons={[]}
        />
    );
}

let root: Root;
let modal: HTMLDivElement;
let imageWidth: number;

beforeEach(() => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    modal = document.createElement("div");
    modal.id = "modal-root";
    document.body.append(modal);
    root = createRoot(document.createElement("div"));
    imageWidth = 600;
    jest.spyOn(window, "Image").mockImplementation(() => {
        const img = document.createElement("img");
        img.width = imageWidth;
        img.height = 400;
        Object.defineProperty(img, "src", {set: () => img.dispatchEvent(new Event("load"))});
        return img;
    });
});

afterEach(() => {
    act(() => root.unmount());
    modal.remove();
    document.documentElement.removeAttribute("dir");
    jest.restoreAllMocks();
    jest.useRealTimers();
});

function image(section: "prev" | "main" | "next"): HTMLImageElement {
    return modal.querySelector<HTMLImageElement>(`.lightbox-image-${section}`)!;
}

function xPosition(element: HTMLElement): number {
    return Number(/translate3d\(([-.\d]+)px,/.exec(element.style.transform)?.[1]);
}

test.each([
    ["ltr", -200],
    ["rtl", 200]
])("centers an image wider than the viewport in %s", (dir, offset) => {
    document.documentElement.dir = dir;
    imageWidth = window.innerWidth + 400;
    act(() => root.render(<Gallery/>));

    expect(xPosition(image("main"))).toBe(offset);
});

function pointer(
    type: string, x: number, y: number, pointerType = "touch", pointerId = 1,
    target: EventTarget = type === "pointerdown" ? image("main") : window
): void {
    const event = Object.assign(new MouseEvent(type, {
        bubbles: true, cancelable: true, clientX: x, clientY: y,
        buttons: type === "pointerdown" || type === "pointermove" ? 1 : 0
    }), {pointerType, pointerId});
    act(() => { target.dispatchEvent(event); });
}

test.each<[string, string, "prev" | "next", number, number]>([
    ["ltr", "touch", "next", -240, 1],
    ["ltr", "mouse", "prev", 240, -1],
    ["rtl", "touch", "next", 240, -1],
    ["rtl", "mouse", "prev", -240, 1]
])("%s %s drag reveals the %s image before release", (dir, device, direction, delta, side) => {
    document.documentElement.dir = dir;
    act(() => root.render(<Gallery/>));
    const current = image("main");
    const neighbor = image(direction);
    const neighborStart = xPosition(neighbor);
    expect(neighborStart).toBe(side * window.innerWidth);

    pointer("pointerdown", 400, 300, device);
    pointer("pointermove", 400 + delta, 300, device);

    expect(xPosition(current)).toBe(delta);
    expect(xPosition(neighbor)).toBe(neighborStart + delta);
    expect(current.style.transition).toBe("");

    pointer("pointerup", 400 + delta, 300, device);
    expect(image("main")).toBe(neighbor);
    expect(xPosition(neighbor)).toBe(0);
    expect(neighbor.style.transition).toContain("transform");
});

test.each<[string, "prev" | "next"]>([
    ["ArrowLeft", "next"],
    ["ArrowRight", "prev"]
])("in RTL, %s moves to the %s image", (key, direction) => {
    document.documentElement.dir = "rtl";
    act(() => root.render(<Gallery/>));
    const neighbor = image(direction);

    act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", {key, cancelable: true}));
    });

    expect(image("main")).toBe(neighbor);
});

test.each<[number, "prev" | "next"]>([
    [-120, "next"],
    [120, "prev"]
])("in RTL, a horizontal wheel delta of %i moves to the %s image", (deltaX, direction) => {
    document.documentElement.dir = "rtl";
    act(() => root.render(<Gallery/>));
    const neighbor = image(direction);

    act(() => {
        image("main").dispatchEvent(new WheelEvent("wheel", {deltaX, bubbles: true}));
    });

    expect(image("main")).toBe(neighbor);
});

test.each<[string, string, "prev" | "next", string]>([
    ["ltr", "previous-image", "prev", "chevron_left.isvg"],
    ["ltr", "next-image", "next", "chevron_right.isvg"],
    ["rtl", "previous-image", "prev", "chevron_left.isvg"],
    ["rtl", "next-image", "next", "chevron_right.isvg"]
])("in %s, the %s button uses a directional arrow and opens the %s image", (dir, label, direction, icon) => {
    document.documentElement.dir = dir;
    act(() => root.render(<Gallery/>));
    const button = modal.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const neighbor = image(direction);

    const arrow = button.querySelector("svg")!;
    expect(arrow.textContent).toBe(icon);
    expect(arrow.classList.contains("directional-icon")).toBe(true);
    act(() => button.click());
    expect(image("main")).toBe(neighbor);
});

test.each<[string, "prev" | "next", number]>([
    ["touch", "next", -240],
    ["mouse", "prev", 240]
])("%s drag from the %s button moves the gallery", (device, direction, delta) => {
    act(() => root.render(<Gallery/>));
    const button = modal.querySelector<HTMLButtonElement>(`.lightbox-nav-button-${direction}`)!;
    const current = image("main");
    const neighbor = image(direction);
    const neighborStart = xPosition(neighbor);
    const x = direction === "prev" ? 30 : window.innerWidth - 30;
    pointer("pointerdown", x, 300, device, 1, button.firstElementChild!);
    pointer("pointermove", x + delta, 300, device);

    expect(xPosition(current)).toBe(delta);
    expect(xPosition(neighbor)).toBe(neighborStart + delta);

    pointer("pointerup", x + delta, 300, device);
    expect(image("main")).toBe(neighbor);
});

test.each(["a fresh tap", "the suppression timeout"])("a navigation button responds after %s", recovery => {
    jest.useFakeTimers();
    act(() => root.render(<Gallery/>));
    const button = modal.querySelector<HTMLButtonElement>(".lightbox-nav-button-next")!;
    const current = image("main");
    const next = image("next");
    const x = window.innerWidth - 30;
    const click = () => act(() => {
        button.dispatchEvent(new MouseEvent("click", {bubbles: true, cancelable: true, detail: 1}));
    });

    pointer("pointerdown", x, 300, "mouse", 1, button);
    pointer("pointermove", x - 60, 300, "mouse");
    pointer("pointermove", x, 300, "mouse");
    pointer("pointerup", x, 300, "mouse", 1, button);
    click();
    expect(image("main")).toBe(current);

    if (recovery === "a fresh tap") {
        pointer("pointerdown", x, 300, "mouse", 1, button);
        pointer("pointerup", x, 300, "mouse", 1, button);
    } else {
        act(() => jest.advanceTimersByTime(100));
    }
    click();
    expect(image("main")).toBe(next);
});

test.each<[string, number, number]>([
    ["pointerup", 60, 0],
    ["pointerup", 240, 200],
    ["pointercancel", 240, 0]
])("recenters the same image after %s at (%i, %i)", (end: string, dx: number, dy: number) => {
    act(() => root.render(<Gallery/>));
    const current = image("main");
    pointer("pointerdown", 400, 300);
    pointer("pointermove", 400 + dx, 300 + dy);
    pointer(end, 400 + dx, 300 + dy);

    expect(image("main")).toBe(current);
    expect(xPosition(current)).toBe(0);
    expect(current.style.transition).toContain("transform");
    act(() => current.click());
    expect(modal.querySelector(".lightbox-outer")!.classList.contains("transparent")).toBe(false);
});

test.each([
    ["ltr", 250, -80, 1],
    ["rtl", -250, 80, -1]
] as const)("%s keeps the first image at the edge and follows the pointer when it reverses", (dir, away, toward, side) => {
    document.documentElement.dir = dir;
    act(() => root.render(<Gallery start={0}/>));
    pointer("pointerdown", 400, 300);
    pointer("pointermove", 400 + away, 300);
    expect(xPosition(image("main"))).toBe(0);
    pointer("pointermove", 400 + toward, 300);
    expect(xPosition(image("main"))).toBe(toward);
    expect(xPosition(image("next"))).toBe(side * window.innerWidth + toward);
});

test("switches from dragging the slides to zooming and panning the current image", () => {
    act(() => root.render(<Gallery/>));
    const current = image("main");
    const neighbor = image("next");
    pointer("pointerdown", 600, 300);
    pointer("pointermove", 200, 300);
    pointer("pointerdown", 850, 300, "touch", 2, neighbor);
    expect(xPosition(current)).toBe(0);
    expect(xPosition(neighbor)).toBe(window.innerWidth);

    pointer("pointermove", 910, 300, "touch", 2);
    expect(current.style.cursor).toBe("move");
    pointer("pointerup", 910, 300, "touch", 2);
    const panStart = xPosition(current);
    pointer("pointermove", 240, 300);
    expect(xPosition(current)).toBe(panStart + 40);
    expect(xPosition(neighbor)).toBe(window.innerWidth);
    pointer("pointerup", 240, 300);
    expect(image("main")).toBe(current);
});

function openVideo() {
    const video: LightboxSource = {...images[1], type: "video", url: "clip.mp4"};
    act(() => root.render(<Gallery sources={[images[0], video, images[2]]}/>));
    const current = modal.querySelector<HTMLElement>(".lightbox-video-main")!;
    const player = current.querySelector<HTMLElement>(".lightbox-video-player")!;
    return {current, player, surface: player.querySelector("video")!};
}

test.each(["touch", "mouse"])("%s swipe on a video moves the gallery and consumes the tap", (device: string) => {
    const {current, player, surface} = openVideo();
    const next = image("next");
    const playerRelease = jest.fn();
    player.addEventListener("pointerup", playerRelease);

    pointer("pointerdown", 400, 300, device, 1, surface);
    pointer("pointermove", 160, 300, device, 1, surface);
    expect(xPosition(current)).toBe(-240);
    expect(xPosition(next)).toBe(window.innerWidth - 240);
    pointer("pointerup", 160, 300, device, 1, surface);
    expect(image("main")).toBe(next);
    expect(playerRelease).not.toHaveBeenCalled();
});

test("a short video drag is consumed even after reversing back to its starting point", () => {
    const {current, player, surface} = openVideo();
    const playerRelease = jest.fn();
    player.addEventListener("pointerup", playerRelease);

    pointer("pointerdown", 400, 300, "touch", 1, surface);
    pointer("pointermove", 360, 300, "touch", 1, surface);
    pointer("pointermove", 400, 300, "touch", 1, surface);
    pointer("pointerup", 400, 300, "touch", 1, surface);
    expect(current.classList.contains("lightbox-video-main")).toBe(true);
    expect(playerRelease).not.toHaveBeenCalled();

    pointer("pointerdown", 400, 300, "touch", 1, surface);
    pointer("pointerup", 401, 300, "touch", 1, surface);
    expect(playerRelease).toHaveBeenCalledTimes(1);
});

test("dragging the player's seek slider leaves the video in place", () => {
    const {current, player} = openVideo();
    const slider = player.querySelector(".media-slider__track")!;
    const playerRelease = jest.fn();
    slider.addEventListener("pointerup", playerRelease);

    pointer("pointerdown", 400, 300, "mouse", 1, slider);
    pointer("pointermove", 160, 300, "mouse", 1, slider);
    expect(xPosition(current)).toBe(0);
    pointer("pointerup", 160, 300, "mouse", 1, slider);
    expect(playerRelease).toHaveBeenCalledTimes(1);
    expect(current.classList.contains("lightbox-video-main")).toBe(true);
});

test("a fullscreen video keeps its own gestures", () => {
    const {current, player, surface} = openVideo();
    Object.defineProperty(document, "fullscreenElement", {configurable: true, value: player});
    try {
        pointer("pointerdown", 400, 300, "touch", 1, surface);
        pointer("pointermove", 160, 300, "touch", 1, surface);
        expect(xPosition(current)).toBe(0);
        pointer("pointerup", 160, 300, "touch", 1, surface);
        expect(current.classList.contains("lightbox-video-main")).toBe(true);
    } finally {
        Reflect.deleteProperty(document, "fullscreenElement");
    }
});
