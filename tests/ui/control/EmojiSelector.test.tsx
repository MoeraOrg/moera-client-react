import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import i18n from "i18n";
import { getHomeOwnerGender } from "state/home/selectors";
import { getReactionEmoji } from "ui/control/reaction-emoji";
import { EmojiListInput } from "ui/control/EmojiListInput";
import { ReactionButton } from "ui/control/ReactionButton";
import { msThumbsUpSolid } from "ui/material-symbols";
import { OverlaysManager } from "ui/overlays/overlays";

jest.mock("title-case", () => ({titleCase: (text: string) => text}));
jest.mock("react-redux", () => ({useSelector: (selector: (state: object) => unknown) => selector({})}));
jest.mock("api", () => jest.requireActual("api/node/reaction-emojis"));
jest.mock("state/home/selectors", () => ({getHomeOwnerGender: jest.fn()}));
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

beforeEach(async () => {
    await i18n.changeLanguage("en");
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
    const title = i18n.t(`reaction-title.${name}`);
    return parent.querySelector(`[title="${title}"]`)!.closest("button")!;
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

test.each([
    {gender: "Female", targetGender: "Male", disagree: "לא מסכימה", chill: "תרגיע"},
    {gender: "Male", targetGender: "Female", disagree: "לא מסכים", chill: "תרגיעי"}
])("Hebrew captions and choices distinguish $gender reacting to $targetGender", async ({
    gender, targetGender, disagree, chill
}) => {
    await i18n.changeLanguage("he");
    container.dir = "rtl";
    jest.mocked(getHomeOwnerGender).mockReturnValue(gender);
    jest.useFakeTimers();
    act(() => root.render(
        <ReactionButton icon={msThumbsUpSolid} emoji={0x2694} negative invisible={false} targetGender={targetGender}
                        onReactionAdd={jest.fn()} onReactionDelete={jest.fn()}/>
    ));
    expect(container.querySelector(".caption")?.textContent).toBe(disagree);
    act(() => {
        container.querySelector("button")!.dispatchEvent(new MouseEvent("mouseenter"));
    });
    await act(async () => jest.runOnlyPendingTimers());
    expect(container.querySelector(`[title="${disagree}"]`)).not.toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>(".choice.expand")!.click());
    expect(container.querySelector(`[title="${chill}"]`)).not.toBeNull();
});

test.each([
    ["en", "Tired", "Tired"],
    ["he", "עייף", "עייפה"],
    ["pl", "Zmęczony", "Zmęczona"],
    ["ru", "Устал", "Устала"],
    ["uk", "Втомився", "Втомилася"]
])("tired uses the reaction owner's gender in %s", (language, male, female) => {
    const title = (ownerGender: string | null) =>
        getReactionEmoji({emoji: 0x1f971, ownerGender}, "Female", i18n.getFixedT(language))?.title;
    expect(title("Male")).toBe(male);
    expect(title("Female")).toBe(female);
    expect(title(null)).toBe(male);
});

test("Hebrew wishes use the recipient's gender with a plural fallback", () => {
    const title = (targetGender: string | null) =>
        getReactionEmoji({emoji: 0x1f379, ownerGender: "Female"}, targetGender, i18n.getFixedT("he"))?.title;
    expect(title("Male")).toBe("תיהנה");
    expect(title("Female")).toBe("תיהני");
    expect(title(null)).toBe("תיהנו");
    expect(title("custom")).toBe("תיהנו");
});
