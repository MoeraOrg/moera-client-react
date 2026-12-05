import React, { act, useEffect, useRef } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { PrivateMediaFileInfo } from "api";
import { AndroidMedia } from "api/android/media-upload";
import type { AndroidJsInterface, AndroidMessageMediaUploadState } from "api/android/types";
import { validateSchema } from "api/node/safe";
import { SafeValidateResult } from "safe/types";
import { LocalMediaUploadSource } from "state/mediaupload/media-source";
import { AndroidUploaderHandle, useAndroidUploader } from "ui/hook/android-uploader";
import {
    RichTextEditorMediaContext, useRichTextEditorMedia, useStickerInput
} from "ui/control/richtexteditor/media/rich-text-editor-media-context";

jest.mock("ui/browser", () => ({clientId: "test-client", isAndroidApp: () => true}));
jest.mock("api/node/safe", () => ({validateSchema: jest.fn()}));

const media: PrivateMediaFileInfo = {
    id: "server-media-1",
    hash: "hash",
    digest: "digest",
    path: "/media/server-media-1",
    mimeType: "video/mp4",
    width: 1920,
    height: 1080,
    orientation: 0,
    size: 1000
};

const source: AndroidMedia = {
    id: "local-media-1",
    name: "video.mp4",
    type: "video/mp4",
    size: 1000,
    thumbnail: "data:image/jpeg;base64,AA=="
};

function createAndroid(apiVersion: number = 3) {
    const android = {
        acknowledgeMediaUpload: jest.fn<(id: string) => void>(),
        abandonDraft: jest.fn<(draftId: string) => void>(),
        assignMediaUploadsToDraft: jest.fn<(draftId: string) => void>(),
        assignMediaUploadToDraft: jest.fn<(id: string, draftId: string) => void>(),
        cancelMediaUpload: jest.fn<(id: string) => void>(),
        discardSelectedMedia: jest.fn<(id: string) => void>(),
        getApiVersion: jest.fn(() => apiVersion),
        getContentUriFileName: jest.fn<(uri: string) => string | null>(),
        getContentUriMimeType: jest.fn<(uri: string) => string | null>(),
        readContentUri: jest.fn<(uri: string) => string | null>(),
        requestMediaUploadStates: jest.fn<() => void>(),
        setStickerInput: jest.fn<(editor: string, accept: string) => void>(),
        setWebClientCapabilities: jest.fn<(json: string) => void>(),
        startMediaUpload: jest.fn<(id: string, downsize: boolean, draftId: string | null) => void>()
    };
    return android as typeof android & AndroidJsInterface;
}

function uploadState(draftId: string): AndroidMessageMediaUploadState {
    return {
        source: "moera-android",
        action: "media-upload-state",
        id: source.id,
        draftId,
        state: "UPLOADING",
        name: source.name,
        mimeType: source.type,
        thumbnail: source.thumbnail,
        loaded: 250,
        total: source.size
    };
}

function postAndroidMessage(message: object): void {
    window.dispatchEvent(new MessageEvent("message", {data: JSON.stringify(message)}));
}

interface HarnessProps {
    draftId: string | null;
    draftReady?: boolean;
    stickerAccept?: string;
    autoFocus?: boolean;
    onStickerError?: (error: Error) => void;
    mediaIds?: readonly string[];
    onSelectedMedia: (files: LocalMediaUploadSource[]) => void;
    onRestoreMedia: (files: AndroidMedia[]) => void;
    onHandle: (handle: AndroidUploaderHandle) => void;
}

function EditorBody({autoFocus}: {autoFocus?: boolean}) {
    const ref = useRef<HTMLTextAreaElement>(null);
    useStickerInput(ref);
    return React.createElement("textarea", {ref, autoFocus});
}

function Harness({
    draftId, draftReady = true, mediaIds = [], stickerAccept = "", autoFocus, onStickerError = () => {},
    onSelectedMedia, onRestoreMedia, onHandle
}: HarnessProps) {
    const media = useRichTextEditorMedia();
    const handle = useAndroidUploader({
        draftId,
        draftReady,
        draftMediaIds: mediaIds,
        onSelectedMedia,
        stickerAccept,
        onAttachMedia: onRestoreMedia,
        onStickerError
    });
    useEffect(() => {
        onHandle(handle);
    }, [handle, onHandle]);
    return React.createElement(RichTextEditorMediaContext.Provider, {value: {...media, bindStickerInput: handle.bindStickerInput}},
        React.createElement(EditorBody, {autoFocus}));
}

function renderUploader(draftId: string | null, mediaIds: readonly string[] = []) {
    let handle: AndroidUploaderHandle | null = null;
    const onSelectedMedia = jest.fn<(files: LocalMediaUploadSource[]) => void>();
    const onRestoreMedia = jest.fn<(files: AndroidMedia[]) => void>();
    const onHandle = (uploader: AndroidUploaderHandle) => {
        handle = uploader;
    };
    const render = (nextDraftId: string | null, nextMediaIds: readonly string[] = mediaIds) =>
        act(() => root.render(React.createElement(Harness, {
            draftId: nextDraftId,
            mediaIds: nextMediaIds,
            onSelectedMedia,
            onRestoreMedia,
            onHandle
        })));
    render(draftId);
    return {
        onSelectedMedia,
        onRestoreMedia,
        render,
        getHandle: () => {
            if (handle == null) {
                throw new Error("Uploader handle was not returned");
            }
            return handle;
        }
    };
}

let container: HTMLDivElement;
let root: Root;

describe("useAndroidUploader", () => {
    beforeEach(() => {
        (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
        jest.mocked(validateSchema).mockImplementation(
            async (_schema: string, data: unknown): Promise<SafeValidateResult> => ({valid: true, data})
        );
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        delete window.Android;
        jest.useRealTimers();
    });

    test("performs the handshake and requests states for its draft", () => {
        const android = createAndroid();
        window.Android = android;

        const {getHandle} = renderUploader("draft-1");

        expect(getHandle().enabled).toBe(true);
        expect(JSON.parse(android.setWebClientCapabilities.mock.calls[0][0])).toEqual({
            nativeMediaUpload: 1,
            clientId: "test-client"
        });
        expect(android.assignMediaUploadsToDraft).toHaveBeenCalledWith("draft-1");
        expect(android.requestMediaUploadStates).toHaveBeenCalledTimes(1);
    });

    test("registers an already focused sticker input when its formats load and clears it on unmount", () => {
        const android = createAndroid(4);
        window.Android = android;
        const renderBody = (stickerAccept: string) => act(() => root.render(React.createElement(Harness, {
            draftId: null, autoFocus: true, stickerAccept, onSelectedMedia: jest.fn(), onRestoreMedia: jest.fn(),
            onHandle: jest.fn()
        })));

        renderBody("");
        expect(document.activeElement).toBe(container.querySelector("textarea"));
        expect(android.setStickerInput).not.toHaveBeenCalled();
        renderBody("image/png,image/webp");
        expect(android.setStickerInput).toHaveBeenCalledWith(expect.any(String), "image/png,image/webp");
        const [editor] = android.setStickerInput.mock.lastCall!;
        renderBody("");
        expect(android.setStickerInput).toHaveBeenLastCalledWith(editor, "");
        renderBody("image/gif");
        expect(android.setStickerInput).toHaveBeenLastCalledWith(editor, "image/gif");
        act(() => root.render(null));
        expect(android.setStickerInput).toHaveBeenLastCalledWith(editor, "");
    });

    test("leaves sticker registration off with an older Android bridge", () => {
        const android = createAndroid(3);
        window.Android = android;
        act(() => root.render(React.createElement(Harness, {
            draftId: null, autoFocus: true, stickerAccept: "image/webp", onSelectedMedia: jest.fn(),
            onRestoreMedia: jest.fn(), onHandle: jest.fn()
        })));
        expect(android.setStickerInput).not.toHaveBeenCalled();
    });

    test("assigns only the current editor's files on first save and restores shared media to that draft", () => {
        jest.useFakeTimers();
        const android = createAndroid(4);
        window.Android = android;
        const restored = [jest.fn(), jest.fn()];
        const handles: AndroidUploaderHandle[] = [];
        const render = (drafts: (string | null)[]) => act(() => root.render(React.createElement(React.Fragment, null,
            ...drafts.map((draftId: string | null, index: number) => React.createElement(Harness, {
                key: index, draftId, draftReady: index === 1 || drafts[1] == null,
                onSelectedMedia: jest.fn(), onRestoreMedia: restored[index],
                onHandle: (handle: AndroidUploaderHandle) => { handles[index] = handle; }
            }))
        )));
        render([null, null]);
        expect(JSON.parse(android.setWebClientCapabilities.mock.calls[0][0]).nativeMediaUpload).toBe(2);
        void handles[0].upload(source, true).catch(() => {});
        void handles[1].upload({...source, id: "second-file"}, false).catch(() => {});
        act(() => {
            for (const id of [source.id, "second-file"]) {
                postAndroidMessage({...uploadState(""), id, draftId: null, clientId: "test-client"});
            }
            jest.runAllTimers();
        });
        expect(restored[0]).not.toHaveBeenCalled();
        expect(restored[1]).not.toHaveBeenCalled();

        render([null, "second-draft"]);
        expect(android.assignMediaUploadToDraft.mock.calls).toEqual([["second-file", "second-draft"]]);
        expect(android.assignMediaUploadsToDraft).toHaveBeenCalledWith("second-draft");
        act(() => {
            postAndroidMessage({...uploadState("second-draft"), id: "shared-file"});
            jest.runAllTimers();
        });
        expect(restored[1]).toHaveBeenCalledWith([{...source, id: "shared-file"}]);
        expect(restored[0]).not.toHaveBeenCalled();
        expect(android.startMediaUpload).toHaveBeenCalledTimes(2);

        render(["first-draft", "second-draft"]);
        expect(android.assignMediaUploadToDraft).toHaveBeenCalledWith(source.id, "first-draft");
        expect(android.assignMediaUploadsToDraft).not.toHaveBeenCalledWith("first-draft");
    });

    test("delivers a sticker and its errors only to the originating editor after focus moves", () => {
        const android = createAndroid(4);
        window.Android = android;
        const editors = Array.from({length: 2}, () => ({
            attach: jest.fn(), select: jest.fn(), error: jest.fn(), handle: null as AndroidUploaderHandle | null
        }));
        act(() => root.render(React.createElement(React.Fragment, null, ...editors.map((editor: typeof editors[number], index: number) =>
            React.createElement(Harness, {
                key: index, draftId: null, autoFocus: index === 0, stickerAccept: "image/webp",
                onSelectedMedia: editor.select, onRestoreMedia: editor.attach, onStickerError: editor.error,
                onHandle: (handle: AndroidUploaderHandle) => editor.handle = handle
            })
        ))));
        expect(android.setStickerInput).toHaveBeenCalledWith(expect.any(String), "image/webp");
        const [owner] = android.setStickerInput.mock.lastCall!;
        act(() => container.querySelectorAll("textarea")[1].focus());
        expect(android.setStickerInput).toHaveBeenCalledWith(owner, "");
        expect(android.setStickerInput.mock.lastCall![0]).not.toBe(owner);
        editors[1].handle!.expectSelection();

        const item = {id: "sticker", name: "hello.webp", mimeType: "image/webp", size: 100, thumbnail: null};
        const selection = {source: "moera-android", action: "media-selected", items: [item]};
        act(() => postAndroidMessage({...selection, stickerEditorId: owner}));
        expect(editors[0].attach).toHaveBeenCalledWith([{
            id: "sticker", name: "hello.webp", type: "image/webp", size: 100, thumbnail: null
        }]);
        expect(editors[1].select).not.toHaveBeenCalled();

        expect(editors[1].attach).not.toHaveBeenCalled();
        act(() => postAndroidMessage({
            source: "moera-android", action: "media-selection-failed", stickerEditorId: owner,
            error: {code: "read-failed", message: "Cannot read this sticker"}
        }));
        expect(editors[0].error).toHaveBeenCalledWith(expect.objectContaining({message: "Cannot read this sticker"}));
        expect(editors[1].error).not.toHaveBeenCalled();
        act(() => postAndroidMessage(selection));
        expect(editors[1].select).toHaveBeenCalledTimes(1);
        expect(editors[0].select).not.toHaveBeenCalled();
    });

    test("delivers a picker result only after this editor requested it", () => {
        const android = createAndroid();
        window.Android = android;
        const {onSelectedMedia, getHandle} = renderUploader("draft-1");

        act(() => postAndroidMessage({
            source: "moera-android",
            action: "media-selected",
            items: [{
                id: source.id,
                name: source.name,
                mimeType: source.type,
                size: source.size,
                thumbnail: source.thumbnail
            }]
        }));
        expect(onSelectedMedia).not.toHaveBeenCalled();

        getHandle().expectSelection();
        act(() => postAndroidMessage({
            source: "moera-android",
            action: "media-selected",
            items: [{
                id: source.id,
                name: source.name,
                mimeType: source.type,
                size: source.size,
                thumbnail: source.thumbnail
            }]
        }));
        expect(onSelectedMedia).toHaveBeenCalledWith([source]);
    });

    test("uses the saved draft when a selection starts uploading after the first autosave", () => {
        const android = createAndroid(4);
        window.Android = android;
        const {getHandle, render} = renderUploader(null);
        const upload = getHandle().upload;
        render("saved");
        void upload(source, false).catch(() => {});
        expect(android.startMediaUpload).toHaveBeenCalledWith(source.id, false, "saved");
    });

    test("starts and completes an upload owned by the hook draft", async () => {
        const android = createAndroid();
        window.Android = android;
        const {getHandle} = renderUploader("draft-1");
        const onProgress = jest.fn<(loaded: number, total: number) => void>();

        const promise = getHandle().upload(source, false, onProgress);
        expect(android.startMediaUpload).toHaveBeenCalledWith(source.id, false, "draft-1");

        act(() => postAndroidMessage({
            source: "moera-android",
            action: "media-upload-progress",
            id: source.id,
            draftId: "draft-1",
            loaded: 250,
            total: source.size
        }));
        expect(onProgress).toHaveBeenCalledWith(250, source.size);

        await act(async () => postAndroidMessage({
            source: "moera-android",
            action: "media-upload-completed",
            id: source.id,
            draftId: "draft-1",
            media
        }));
        await expect(promise).resolves.toEqual(media);
    });

    test("keeps a pending upload when an empty editor obtains a draft ID", async () => {
        const android = createAndroid();
        window.Android = android;
        let finishValidation!: () => void;
        jest.mocked(validateSchema).mockImplementation((_schema: string, data: unknown) => new Promise<SafeValidateResult>((
            resolve: (result: SafeValidateResult) => void
        ) => {
            finishValidation = () => resolve({valid: true, data});
        }));
        const {getHandle, render} = renderUploader(null);
        const promise = getHandle().upload(source, false);
        expect(android.startMediaUpload).toHaveBeenCalledWith(source.id, false, null);

        act(() => postAndroidMessage({
            source: "moera-android",
            action: "media-upload-completed",
            id: source.id,
            draftId: null,
            media
        }));

        render("draft-2");

        expect(android.assignMediaUploadsToDraft).toHaveBeenCalledWith("draft-2");
        await act(async () => finishValidation());
        await expect(promise).resolves.toEqual(media);
    });

    test("two hook instances restore only their own draft", async () => {
        jest.useFakeTimers();
        const android = createAndroid();
        window.Android = android;
        let handle1: AndroidUploaderHandle | null = null;
        let handle2: AndroidUploaderHandle | null = null;
        const onSelectedMedia1 = jest.fn<(files: LocalMediaUploadSource[]) => void>();
        const onSelectedMedia2 = jest.fn<(files: LocalMediaUploadSource[]) => void>();
        const onRestoreMedia1 = jest.fn<(files: AndroidMedia[]) => void>();
        const onRestoreMedia2 = jest.fn<(files: AndroidMedia[]) => void>();
        act(() => {
            root.render(React.createElement(React.Fragment, null,
                React.createElement(Harness, {
                    draftId: "draft-1",
                    onSelectedMedia: onSelectedMedia1,
                    onRestoreMedia: onRestoreMedia1,
                    onHandle: (uploader: AndroidUploaderHandle) => handle1 = uploader
                }),
                React.createElement(Harness, {
                    draftId: "draft-2",
                    onSelectedMedia: onSelectedMedia2,
                    onRestoreMedia: onRestoreMedia2,
                    onHandle: (uploader: AndroidUploaderHandle) => handle2 = uploader
                })
            ));
        });
        expect(handle1).not.toBeNull();
        expect(handle2).not.toBeNull();

        act(() => {
            postAndroidMessage(uploadState("draft-1"));
            postAndroidMessage({...uploadState("draft-2"), id: "local-media-2"});
            jest.runAllTimers();
        });

        expect(onRestoreMedia1).toHaveBeenCalledWith([source]);
        expect(onRestoreMedia2).toHaveBeenCalledWith([{...source, id: "local-media-2"}]);
    });

    test("acknowledges a completed upload already saved in the same draft", async () => {
        const android = createAndroid();
        window.Android = android;
        renderUploader("draft-1", [media.id]);

        await act(async () => postAndroidMessage({
            ...uploadState("draft-1"),
            state: "COMPLETED",
            loaded: source.size,
            media
        }));

        expect(android.acknowledgeMediaUpload).toHaveBeenCalledWith(source.id);
    });

    test("remembers a locally completed upload until the draft saves it", async () => {
        const android = createAndroid();
        window.Android = android;
        const {getHandle, onRestoreMedia, render} = renderUploader("draft-1");
        const promise = getHandle().upload(source, false);

        await act(async () => postAndroidMessage({
            source: "moera-android",
            action: "media-upload-completed",
            id: source.id,
            draftId: "draft-1",
            media
        }));
        await expect(promise).resolves.toEqual(media);
        expect(onRestoreMedia).not.toHaveBeenCalled();
        expect(android.acknowledgeMediaUpload).not.toHaveBeenCalled();

        render("draft-1", [media.id]);

        expect(android.acknowledgeMediaUpload).toHaveBeenCalledWith(source.id);
        expect(onRestoreMedia).not.toHaveBeenCalled();
    });
});
