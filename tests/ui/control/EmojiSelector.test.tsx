import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import { EmojiListInput } from "ui/control/EmojiListInput";
import { ReactionButton } from "ui/control/ReactionButton";
import { msThumbsUpSolid } from "ui/material-symbols";
import { OverlaysManager } from "ui/overlays/overlays";

jest.mock("react-i18next", () => ({useTranslation: () => ({t: (key: string) => key})}));
jest.mock("react-redux", () => ({useSelector: (selector: (state: object) => unknown) => selector({})}));
jest.mock("api", () => jest.requireActual("api/node/reaction-emojis"));
jest.mock("i18n", () => ({}));
jest.mock("state/settings/selectors", () => ({getFeedWidth: () => 600, getSetting: () => null}));
jest.mock("ui/browser", () => ({disableBodyScroll: () => {}, enableBodyScroll: () => {}, isTouchScreen: () => false}));
jest.mock("ui/hook", () => ({...jest.requireActual("ui/hook/parent-context"), useIsTinyScreen: () => false}));
jest.mock("ui/page/MobileBack", () => () => null);
jest.mock("ui/control", () => ({
    ...jest.requireActual("ui/control/Button"),
    ...jest.requireActual("ui/control/DelayedPopover"),
    ...jest.requireActual("ui/control/EmojiButton"),
    ...jest.requireActual("ui/control/EmojiChoice"),
    ...jest.requireActual("ui/control/EmojiListDialog"),
    ...jest.requireActual("ui/control/EmojiSelector"),
    ...jest.requireActual("ui/control/ModalDialog"),
    ...jest.requireActual("ui/control/popover-context"),
    ...jest.requireActual("ui/control/ReactionEmojiButton")
}));

let container: HTMLDivElement;
let modal: HTMLDivElement;
let root: Root;

beforeAll(() => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    window.overlays = new OverlaysManager();
});

afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

beforeEach(() => {
    container = document.createElement("div");
    modal = document.createElement("div");
    modal.id = "modal-root";
    document.body.append(container, modal);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    modal.remove();
    jest.useRealTimers();
});

function choice(parent: HTMLElement, name: string) {
    return parent.querySelector(`[title="reaction-title.${name}"]`)!.closest("button")!;
}

test.each(["ltr", "rtl"])("reaction settings stay open until the changes are confirmed (%s)", dir => {
    modal.dir = dir;
    const onChange = jest.fn();
    act(() => root.render(<EmojiListInput negative={false} value="" onChange={onChange}/>));
    act(() => container.querySelector<HTMLElement>(".content")!.click());

    act(() => choice(modal, "like").click());
    expect(modal.querySelector(".emoji-list-dialog")).not.toBeNull();
    expect(choice(modal, "like").classList.contains("dimmed")).toBe(true);

    act(() => modal.querySelector<HTMLButtonElement>(".choice.other")!.click());
    expect(onChange).not.toHaveBeenCalled();
    act(() => modal.querySelector<HTMLButtonElement>(".modal-footer .btn-primary")!.click());
    expect(onChange).toHaveBeenCalledWith("1f44d *");
    expect(modal.querySelector(".emoji-list-dialog")).toBeNull();
});

test.each([
    {name: "like", code: 0x1f44d},
    {name: "hot", code: 0x1f525}
])("selecting $name closes the reaction popover", async ({name, code}) => {
    jest.useFakeTimers();
    const onReactionAdd = jest.fn();
    act(() => root.render(
        <ReactionButton icon={msThumbsUpSolid} emoji={null} negative={false} invisible={false}
                        onReactionAdd={onReactionAdd} onReactionDelete={jest.fn()}/>
    ));
    act(() => {
        container.querySelector("button")!.dispatchEvent(new MouseEvent("mouseenter"));
    });
    await act(async () => jest.runOnlyPendingTimers());
    await act(async () => container.querySelector<HTMLButtonElement>(".choice.expand")!.click());

    act(() => choice(container, name).click());
    act(() => jest.advanceTimersByTime(0));
    expect(onReactionAdd).toHaveBeenCalledWith(false, code);
    expect(container.querySelector(".popover")).toBeNull();
});
