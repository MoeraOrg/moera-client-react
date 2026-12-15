import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { ReactEditor, useSlateStatic } from 'slate-react';
import { HistoryEditor } from 'slate-history';

import VisualEditor from "ui/control/richtexteditor/visual/VisualEditor";
import { RichTextValue } from "ui/control/richtexteditor/rich-text-value";
import { LinkElement, Scripture } from "ui/control/richtexteditor/visual/scripture";
import { ScriptureEditor } from "ui/control/richtexteditor/visual/scripture-editor";

jest.mock("react-redux", () => ({useSelector: () => false}));
jest.mock("state/settings/selectors", () => ({getSetting: () => false}));
jest.mock("api", () => ({NodeName: jest.requireActual("api/node-name").NodeName}));
jest.mock("ui/hook", () => ({
    ...jest.requireActual("ui/hook/managed-timeout"),
    useIsTinyScreen: () => false
}));
jest.mock("ui/control", () => ({}));
jest.mock("util/media-images", () => ({}));
jest.mock("sanitize-html", () => Object.assign(jest.fn(), {
    defaults: {allowedTags: [], allowedAttributes: {}, allowedSchemes: []}
}));
jest.mock("mime", () => ({getExtension: jest.fn(), getType: jest.fn()}));
jest.mock("ui/control/richtexteditor/visual/VisualEditorCommands", () =>
    ({children}: {children: React.ReactNode}) => children
);
jest.mock("ui/control/richtexteditor/visual/VisualTextArea", () => () => null);
jest.mock("ui/control/richtexteditor/panel/RichTextEditorPanel", () => () => null);
jest.mock("ui/control/richtexteditor/formatting-menu/RichTextEditorShortPanel", () => () => null);
jest.mock("ui/control/richtexteditor/media/RichTextEditorDropzone", () => () => null);

describe("visual editor", () => {
    let container: HTMLDivElement;
    let root: Root;
    let editor: ScriptureEditor<ReactEditor & HistoryEditor>;
    const onChange = jest.fn();
    const onUrls = jest.fn();

    function EditorProbe() {
        editor = useSlateStatic() as ScriptureEditor<ReactEditor & HistoryEditor>;
        return null;
    }

    async function renderEditor(scripture: Scripture) {
        const value = new RichTextValue(scripture, "html/visual");
        await act(async () => root.render(
            <VisualEditor name="body" value={value} nodeName="alice_0" panelMode="none" noMedia
                          onChange={onChange} onUrls={onUrls}>
                <EditorProbe/>
            </VisualEditor>
        ));
        await act(async () => jest.runAllTimers());
    }

    beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
    afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

    beforeEach(async () => {
        jest.useFakeTimers();
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
        const link: LinkElement = {
            type: "link", href: "https://example.com/old", children: [{text: "Link"}]
        };
        const scripture: Scripture = [{
            type: "paragraph",
            children: [
                {text: ""},
                link,
                {text: ""}
            ]
        }];
        await renderEditor(scripture);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    test("applies an external update without moving the caret or reporting an edit", async () => {
        const point = {path: [0, 1, 0], offset: 2};
        await act(async () => editor.select(point));
        await renderEditor([
            ...editor.children as Scripture,
            {type: "paragraph", children: [{text: "שלום"}]}
        ]);

        expect(editor.string([1])).toBe("שלום");
        expect(editor.selection).toEqual({anchor: point, focus: point});
        expect(onChange).not.toHaveBeenCalled();
        expect(onUrls).not.toHaveBeenCalled();
    });

    test("reports clearing the document once and accepts a subsequent reset", async () => {
        const initial = editor.children as Scripture;
        await act(async () => {
            editor.select([]);
            editor.deleteFragment();
        });
        expect(onChange).toHaveBeenCalledWith([{type: "paragraph", children: [{text: ""}]}]);
        const content = onChange.mock.calls[0][0];
        expect(content).toBe(editor.children);
        await renderEditor(content);
        expect(onUrls).toHaveBeenCalledWith([]);

        await renderEditor(initial);
        expect(editor.string([])).toBe("Link");
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onUrls).toHaveBeenCalledTimes(1);
    });

    test("reports the new URL after editing a link and tracks undo and redo", async () => {
        await act(async () => {
            editor.setNodes<LinkElement>({href: "https://example.com/new"}, {at: [0, 1]});
        });
        await act(async () => jest.runAllTimers());
        expect(onUrls).toHaveBeenLastCalledWith(["https://example.com/new"]);

        await act(async () => editor.undo());
        await act(async () => jest.runAllTimers());
        expect(onUrls).toHaveBeenLastCalledWith(["https://example.com/old"]);

        await act(async () => editor.redo());
        await act(async () => jest.runAllTimers());
        expect(onUrls).toHaveBeenLastCalledWith(["https://example.com/new"]);
    });
});
