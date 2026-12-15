import React, { act, useRef, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Formik, FormikProps } from 'formik';

import { PostingFeatures, PrivateMediaFileInfo } from "api";
import { LocalMediaUploadSource } from "state/mediaupload/media-source";
import { RichTextEditorMediaUploadAction } from "state/richtexteditor/actions";
import type { useAndroidUploader } from "ui/hook/android-uploader";
import { useEditorDropzone } from "ui/control/richtexteditor/media/editor-dropzone";
import RichTextEditorMedia from "ui/control/richtexteditor/media/RichTextEditorMedia";
import { RichTextImageValues } from "ui/control/richtexteditor/media/RichTextImageDialog";
import {
    RichTextEditorMediaInterface,
    useRichTextEditorMedia
} from "ui/control/richtexteditor/media/rich-text-editor-media-context";
import { MediaWithCaption } from "util/media-with-caption";

interface ImageDialogProps {
    files: LocalMediaUploadSource[];
    onSubmit: (ok: boolean, values: Partial<RichTextImageValues>) => void;
}

let mockImageDialogProps: ImageDialogProps | undefined;
let mockAndroid: Parameters<typeof useAndroidUploader>[0];
const mockDispatch = jest.fn();
const mockOnChange = jest.fn();
const mockTextInput = jest.fn();
const mockAndroidUploader = {upload: jest.fn(), discard: jest.fn(), expectSelection: jest.fn()};

jest.mock('react-redux', () => ({
    useSelector: (selector: (state: object) => unknown) => selector({imageEditDialog: {show: false}})
}));
jest.mock('mime', () => ({
    getExtension: (type: string) => {
        const extensions: Record<string, string> = {
            "image/png": "png", "image/webp": "webp", "image/svg+xml": "svg", "video/mp4": "mp4", "application/mp4": "mp4"
        };
        return extensions[type];
    }
}));
jest.mock("state/settings/selectors", () => ({getSetting: () => true, getSettingNode: () => 1000000}));
jest.mock("ui/browser", () => ({isDevMode: () => true}));
jest.mock("ui/hook", () => ({
    useDispatcher: () => mockDispatch,
    useAndroidUploader: (props: typeof mockAndroid) => {
        mockAndroid = props;
        return mockAndroidUploader;
    }
}));
jest.mock("ui/control/richtexteditor/media/RichTextImageDialog", () => (props: ImageDialogProps) => {
    mockImageDialogProps = props;
    return null;
});
jest.mock("ui/control/richtexteditor/dialog/RichTextCopyImageDialog", () => () => null);
jest.mock("ui/control/richtexteditor/dialog/RichTextRenameMediaDialog", () => () => null);
jest.mock("ui/imageeditdialog/ImageEditDialog", () => () => null);

const features = {
    imageFormats: ["image/png", "image/webp", "image/svg+xml"], videoFormats: ["video/mp4", "application/mp4"]
} as PostingFeatures;
let controls: RichTextEditorMediaInterface;
let root: Root;
let container: HTMLDivElement;

function Controls() {
    controls = useRichTextEditorMedia();
    const ref = useRef<HTMLTextAreaElement>(null);
    useEditorDropzone(ref);
    return <>
        <textarea ref={ref} className="editor" onPaste={mockTextInput} onDrop={mockTextInput}/>
        <output {...controls.getRootProps()}>{controls.attachmentType}</output>
    </>;
}

function Editor({postingFeatures = features, disabled, noMedia}: {
    postingFeatures?: PostingFeatures | null;
    disabled?: boolean;
    noMedia?: boolean;
}) {
    const [value, setValue] = useState<(MediaWithCaption | null)[]>([]);
    return (
        <RichTextEditorMedia value={value} features={postingFeatures} nodeName="home" srcFormat="markdown"
                             disabled={disabled} noMedia={noMedia}
                             onChange={media => {setValue(media); mockOnChange(media);}}>
            <Controls/>
        </RichTextEditorMedia>
    );
}

function uploaded(id: string, mimeType: string, attachment: boolean): MediaWithCaption {
    const media: PrivateMediaFileInfo = {
        id, hash: id, digest: id, path: `private/${id}`, mimeType, attachment, size: 100,
        width: attachment ? 0 : 100, height: attachment ? 0 : 100, orientation: 1
    };
    return new MediaWithCaption(media);
}

async function selectFiles(files: File[]) {
    const input = container.querySelector("input")!;
    Object.defineProperty(input, "files", {configurable: true, value: files});
    await act(async () => {
        input.dispatchEvent(new Event("change", {bubbles: true}));
    });
}

async function pasteFiles(...files: File[]) {
    const event = new Event("paste", {bubbles: true, cancelable: true});
    const items = files.map(file => ({kind: "file", type: file.type, getAsFile: () => file}));
    Object.assign(event, {clipboardData: {files, items, types: files.length ? ["Files"] : ["text/plain"]}});
    await act(async () => {
        container.querySelector("textarea")!.dispatchEvent(event);
    });
    return event.defaultPrevented;
}

async function drag(kind: string, file?: File) {
    const event = new Event(kind, {bubbles: true, cancelable: true});
    const items = file ? [{kind: "file", type: file.type, getAsFile: () => file}] : [];
    Object.assign(event, {dataTransfer: {
        items, types: [file ? "Files" : "text/plain"], files: file && kind === "drop" ? [file] : []
    }});
    await act(async () => {
        container.querySelector("textarea")!.dispatchEvent(event);
    });
    return event.defaultPrevented;
}

function uploadRequest(): RichTextEditorMediaUploadAction["payload"] {
    expect(mockDispatch).toHaveBeenCalledTimes(1);
    const action: RichTextEditorMediaUploadAction = mockDispatch.mock.calls[0][0];
    expect(action.type).toBe("RICH_TEXT_EDITOR_MEDIA_UPLOAD");
    return action.payload;
}

beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

beforeEach(() => {
    mockImageDialogProps = undefined;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<Editor/>));
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

const documents = [
    {name: "drawing.SVG", type: "image/svg+xml"},
    {name: "drawing.SVG", type: ""},
    {name: "drawing.SVG", type: "application/octet-stream"},
    {name: "notes.txt", type: "text/plain"},
    {name: "notes.txt", type: ""}
];

test("accepts keyboard stickers only for the supported images in a writable media editor", () => {
    expect(mockAndroid.stickerAccept).toBe("image/png,image/webp");
    act(() => root.render(<Editor disabled/>));
    expect(mockAndroid.stickerAccept).toBe("");
    act(() => root.render(<Editor noMedia/>));
    expect(mockAndroid.stickerAccept).toBe("");
    act(() => root.render(<Editor postingFeatures={null}/>));
    expect(mockAndroid.stickerAccept).toBe("");
});

test("attaches two keyboard stickers alongside an ordinary image with its chosen compression", () => {
    const photo = new File(["photo"], "photo.png", {type: "image/png"});
    const sticker = {id: "one", name: "wave.webp", type: "image/webp", size: 120, thumbnail: null};
    const second = {...sticker, id: "two", name: "smile.webp"};
    const onInsert = jest.fn();
    act(() => controls.openLocalFiles(onInsert));
    act(() => mockAndroid.onSelectedMedia([photo]));
    act(() => mockAndroid.onAttachMedia([sticker]));
    expect(mockImageDialogProps!.files).toEqual([photo]);
    act(() => mockImageDialogProps!.onSubmit(true, {files: [photo], compress: true}));
    act(() => mockAndroid.onAttachMedia([second]));
    const requests = mockDispatch.mock.calls.map(([action]: RichTextEditorMediaUploadAction[]) => action.payload);
    expect(requests.map(({files, compress}: RichTextEditorMediaUploadAction["payload"]) => [files, compress])).toEqual([
        [[sticker], false], [[photo], true], [[second], false]
    ]);
    expect(controls.uploadProgress).toHaveLength(3);
    const media = [uploaded(sticker.id, sticker.type, false), uploaded("photo", photo.type, false),
        uploaded(second.id, second.type, false)];
    act(() => {
        requests[2].onSuccess(0, media[2]);
        requests[1].onSuccess(0, media[1]);
        requests[0].onSuccess(0, media[0]);
    });
    expect(mockOnChange.mock.lastCall![0]).toHaveLength(3);
    expect(mockOnChange).toHaveBeenLastCalledWith(expect.arrayContaining(media));
    expect(onInsert).toHaveBeenCalledWith([media[1]], "large", undefined, undefined, undefined);
    expect(controls.uploadProgress).toHaveLength(0);
});

test("an upload that finishes after the editor is replaced leaves the new body alone", () => {
    const file = {id: "old", name: "old.webp", type: "image/webp", size: 90, thumbnail: null};
    act(() => mockAndroid.onAttachMedia([file]));
    const request = uploadRequest();
    act(() => root.render(<Editor key="next"/>));
    mockOnChange.mockClear();
    act(() => request.onSuccess(0, uploaded("late", "image/webp", false)));
    expect(mockOnChange).not.toHaveBeenCalled();
});

test.each(["success", "failure"])("submit waits for an attachment, then sends the body after %s", async (outcome: string) => {
    const initialValues = {body: {value: "Existing text", media: [] as (MediaWithCaption | null)[]}};
    const form = React.createRef<FormikProps<typeof initialValues>>();
    const onSubmit = jest.fn();
    act(() => root.render(
        <Formik initialValues={initialValues} innerRef={form} onSubmit={onSubmit}>
            {({values, setFieldValue}: FormikProps<typeof initialValues>) => (
                <RichTextEditorMedia name="body" value={values.body.media} features={features} nodeName="home"
                                     srcFormat="markdown"
                                     onChange={(media: typeof initialValues.body.media) => setFieldValue("body.media", media)}>
                    <Controls/>
                </RichTextEditorMedia>
            )}
        </Formik>
    ));
    act(() => controls.setAttachmentType("file"));
    act(() => mockAndroid.onSelectedMedia([new File(["photo"], "photo.png", {type: "image/png"})]));
    const request = uploadRequest();
    await act(async () => {await form.current!.submitForm();});
    expect(onSubmit).not.toHaveBeenCalled();

    const media = uploaded("photo", "image/png", false);
    await act(async () => {
        outcome === "success" ? request.onSuccess(0, media) : request.onFailure(0);
    });
    await act(async () => {await form.current!.submitForm();});
    expect(onSubmit.mock.calls[0][0].body).toEqual({value: "Existing text", media: outcome === "success" ? [media] : []});
});

test.each(documents)("uploads $name ($type) through the document picker", async ({name, type}) => {
    const file = new File(["content"], name, {type});
    act(() => controls.setAttachmentType("file"));

    await selectFiles([file]);

    const request = uploadRequest();
    expect(request.files).toEqual([file]);
    expect(request.compress).toBe(false);
    expect(container.querySelector("output")?.textContent).toBe("file");
    const document = uploaded("document", file.type, true);
    act(() => request.onSuccess(0, document));
    expect(mockOnChange).toHaveBeenLastCalledWith([document]);
});

test.each(documents)("excludes $name ($type) from the image picker", async ({name, type}) => {
    const file = new File(["content"], name, {type});

    await selectFiles([file]);

    expect(mockDispatch).not.toHaveBeenCalled();
    expect(mockImageDialogProps).toBeUndefined();
});

test.each(documents)("uploads Android document $name ($type) without image settings", ({name, type}) => {
    const file = {id: "document", name, type, size: 100, thumbnail: null};
    act(() => controls.setAttachmentType("file"));

    act(() => mockAndroid.onSelectedMedia([file]));

    const request = uploadRequest();
    expect(request.files).toEqual([file]);
    expect(request.compress).toBe(false);
});

test.each(documents)("pastes $name ($type) only in document mode", async ({name, type}) => {
    const file = new File(["content"], name, {type});

    await pasteFiles(file);
    expect(mockDispatch).not.toHaveBeenCalled();
    expect(mockImageDialogProps).toBeUndefined();

    act(() => controls.setAttachmentType("file"));
    expect(await pasteFiles(file)).toBe(true);
    expect(uploadRequest().files).toEqual([file]);
});

test("pastes all supported images and videos together and skips documents", async () => {
    const image = new File(["image"], "image.png", {type: "image/png"});
    const text = new File(["text"], "note.txt", {type: "text/plain"});
    const video = new File(["video"], "clip.mp4", {type: "video/mp4"});

    expect(await pasteFiles(image, text, video)).toBe(true);
    expect(mockTextInput).not.toHaveBeenCalled();
    expect(mockImageDialogProps!.files).toEqual([image, video]);
    expect(mockDispatch).not.toHaveBeenCalled();
});

test("leaves text pastes and drops to the editor", async () => {
    expect(await pasteFiles()).toBe(false);
    expect(await drag("dragenter")).toBe(false);
    await drag("dragover");
    await drag("drop");
    expect(mockTextInput).toHaveBeenCalledTimes(2);
    expect(mockImageDialogProps).toBeUndefined();
    expect(mockDispatch).not.toHaveBeenCalled();
});

test("highlights only the editor during a file drag and clears it on leave and drop", async () => {
    const field = container.querySelector("textarea")!;
    const text = new File(["text"], "notes.txt", {type: "text/plain"});

    await drag("dragenter", text);
    expect(field.classList.contains("editor")).toBe(true);
    expect(field.classList.contains("drag-reject")).toBe(true);
    expect(controls.isDragReject).toBe(false);
    await drag("dragleave", text);
    expect(field.className).toBe("editor");

    act(() => controls.setAttachmentType("file"));
    await drag("dragenter", text);
    expect(field.classList.contains("drag-accept")).toBe(true);
    expect(controls.isDragAccept).toBe(false);
    expect(await drag("dragover", text)).toBe(true);
    expect(await drag("drop", text)).toBe(true);
    expect(field.className).toBe("editor");
    expect(mockTextInput).not.toHaveBeenCalled();
    expect(uploadRequest().files).toEqual([text]);
});

test("removes the highlight and listeners when the editor unmounts", async () => {
    const field = container.querySelector("textarea")!;
    const image = new File(["image"], "image.png", {type: "image/png"});
    await drag("dragenter", image);
    expect(field.classList.contains("drag-accept")).toBe(true);

    act(() => root.render(null));
    expect(field.className).toBe("editor");
    const event = new Event("dragover", {bubbles: true, cancelable: true});
    Object.assign(event, {dataTransfer: {types: ["Files"]}});
    field.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
});

test.each([{disabled: true}, {noMedia: true}])("ignores pasted files when uploads are disabled (%p)", async props => {
    act(() => root.render(<Editor {...props}/>));
    expect(await pasteFiles(new File(["image"], "image.png", {type: "image/png"}))).toBe(false);
    expect(mockImageDialogProps).toBeUndefined();
    expect(mockDispatch).not.toHaveBeenCalled();
});

test("excludes documents from a mixed image selection before opening the dialog", async () => {
    const svg = new File(["<svg/>"], "drawing.svg", {type: "image/svg+xml"});
    const txt = new File(["text"], "notes.txt", {type: "text/plain"});
    const png = new File(["png"], "photo.png", {type: "image/png"});
    const onInsert = jest.fn();
    act(() => controls.openLocalFiles(onInsert));

    await selectFiles([svg, txt, png]);

    expect(mockImageDialogProps!.files.map(file => file.name)).toEqual(["photo.png"]);
    act(() => mockImageDialogProps!.onSubmit(true, {files: [png], compress: true}));
    const request = uploadRequest();
    expect(request.files).toEqual([png]);
    const image = uploaded("png", "image/png", false);
    act(() => request.onSuccess(0, image));
    expect(mockOnChange).toHaveBeenLastCalledWith([image]);
    expect(onInsert).toHaveBeenCalledWith([image], "large", undefined, undefined, undefined);
});

test("attaches SVG and TXT together through the same document upload", async () => {
    const svg = new File(["<svg/>"], "drawing.svg", {type: "image/svg+xml"});
    const txt = new File(["text"], "notes.txt", {type: "text/plain"});
    act(() => controls.setAttachmentType("file"));

    await selectFiles([svg, txt]);

    const request = uploadRequest();
    expect(request.files).toEqual([svg, txt]);
    expect(request.compress).toBe(false);
});

test.each([null, {imageFormats: [], videoFormats: []} as unknown as PostingFeatures])(
    "keeps the image picker closed without supported formats (%p)",
    async postingFeatures => {
        act(() => root.render(<Editor postingFeatures={postingFeatures}/>));
        act(() => controls.openLocalFiles());
        const file = new File(["content"], "drawing.svg", {type: "image/svg+xml"});

        await selectFiles([file]);

        expect(mockDispatch).not.toHaveBeenCalled();
        expect(mockImageDialogProps).toBeUndefined();
        act(() => controls.setAttachmentType("file"));
        await selectFiles([file]);
        expect(uploadRequest().files).toEqual([file]);
    }
);

test.each([
    ["photo.png", "image/png"],
    ["movie.mp4", "video/mp4"],
    ["movie.mp4", "application/mp4"]
])("preserves the image dialog and compression choice for %s (%s)", async (name, type) => {
    const file = new File(["media"], name, {type});

    await selectFiles([file]);

    expect(mockDispatch).not.toHaveBeenCalled();
    act(() => mockImageDialogProps!.onSubmit(true, {files: [file], compress: true}));
    const request = uploadRequest();
    expect(request.files).toEqual([file]);
    expect(request.compress).toBe(true);
});
