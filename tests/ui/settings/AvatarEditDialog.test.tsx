import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { profileImageUpload } from "state/profile/actions";
import AvatarEditDialog from "ui/settings/profile/avatar/AvatarEditDialog";

const mockDispatch = jest.fn();

jest.mock('react-redux', () => ({
    useSelector: (selector: (state: object) => unknown) => selector({profile: {avatarEditDialog: {}}})
}));
jest.mock('react-avatar-editor', () => ({__esModule: true, default: () => null, useAvatarEditor: () => ({})}));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}));
jest.mock("state/node/selectors", () => ({getNodeRootPage: () => ""}));
jest.mock("state/settings/selectors", () => ({getSetting: () => "circle"}));
jest.mock("ui/hook", () => ({useDispatcher: () => mockDispatch}));
jest.mock("ui/control", () => ({
    ModalDialog: ({children}: {children: React.ReactNode}) => children,
    Button: () => null
}));
jest.mock("ui/material-symbols", () => ({Icon: () => null}));
jest.mock("ui/settings/profile/avatar/Rotate", () => () => null);
jest.mock("ui/settings/profile/avatar/AvatarShape", () => () => null);
jest.mock("ui/settings/profile/avatar/Scale", () => () => null);

beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

async function dropFiles(...files: File[]) {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
        act(() => root.render(<AvatarEditDialog/>));
        const event = new Event("drop", {bubbles: true, cancelable: true});
        const items = files.map(file => ({kind: "file", type: file.type, getAsFile: () => file}));
        Object.assign(event, {dataTransfer: {files, items, types: ["Files"]}});
        await act(async () => {
            container.querySelector(".editor")!.dispatchEvent(event);
        });
    } finally {
        act(() => root.unmount());
    }
}

test("does not upload an arbitrary avatar when multiple images are dropped", async () => {
    await dropFiles(new File(["a"], "a.png", {type: "image/png"}), new File(["b"], "b.jpg", {type: "image/jpeg"}));
    expect(mockDispatch).not.toHaveBeenCalled();
});

test.each([
    ["photo.avif", "image/avif"],
    ["photo.JPG", "application/octet-stream"]
])("uploads the single image in a mixed drop by MIME type or extension (%s)", async (name, type) => {
    const image = new File(["image"], name, {type});
    await dropFiles(new File(["text"], "notes.txt", {type: "text/plain"}), image);
    expect(mockDispatch).toHaveBeenCalledTimes(1);
    expect(mockDispatch).toHaveBeenCalledWith(profileImageUpload(image));
});
