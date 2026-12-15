import { RefObject, useEffect, useEffectEvent, useLayoutEffect } from 'react';
import { DropEvent, useDropzone } from 'react-dropzone';

import { useRichTextEditorMedia } from "ui/control/richtexteditor/media/rich-text-editor-media-context";

type DropzoneHandler = (event: DropEvent) => void;

interface EditorDropzoneProps {
    ref: RefObject<HTMLElement | null>;
    onDragEnter?: DropzoneHandler;
    onDragOver?: DropzoneHandler;
    onDragLeave?: DropzoneHandler;
    onDrop?: DropzoneHandler;
    onPaste?: DropzoneHandler;
}

function filesOnly(handler?: DropzoneHandler) {
    return (event: DragEvent) => {
        const data = event.dataTransfer;
        if (data && (data.types.includes("Files") || Array.from(data.items).some(item => item.kind === "file"))) {
            handler?.(event);
        }
    };
}

export function useEditorDropzone(ref: RefObject<HTMLElement | null>) {
    const {dropzoneOptions} = useRichTextEditorMedia();
    const {getRootProps, isDragAccept, isDragReject} = useDropzone({
        ...dropzoneOptions,
        // Keep file drops and pastes out of Slate's text handlers.
        noDragEventsBubbling: true,
        preventDropOnDocument: false
    });
    const {ref: rootRef, ...handlers} = getRootProps<EditorDropzoneProps>();
    const onDragEnter = useEffectEvent(filesOnly(handlers.onDragEnter));
    const onDragOver = useEffectEvent(filesOnly(handlers.onDragOver));
    const onDragLeave = useEffectEvent((event: DragEvent) => handlers.onDragLeave?.(event));
    const onDrop = useEffectEvent(filesOnly(handlers.onDrop));
    const onPaste = useEffectEvent((event: ClipboardEvent) => handlers.onPaste?.(event));

    useEffect(() => {
        const element = ref.current;
        if (element == null || dropzoneOptions.disabled) {
            return;
        }
        rootRef.current = element;
        const controller = new AbortController();
        const options = {signal: controller.signal};
        element.addEventListener("dragenter", onDragEnter, options);
        element.addEventListener("dragover", onDragOver, options);
        element.addEventListener("dragleave", onDragLeave, options);
        element.addEventListener("drop", onDrop, options);
        element.addEventListener("paste", onPaste, options);
        return () => {
            controller.abort();
            rootRef.current = null;
        };
    }, [ref, rootRef, dropzoneOptions.disabled]);

    useLayoutEffect(() => {
        const element = ref.current;
        if (element == null || dropzoneOptions.disabled) {
            return;
        }
        element.classList.toggle("drag-accept", isDragAccept);
        element.classList.toggle("drag-reject", isDragReject);
        return () => element.classList.remove("drag-accept", "drag-reject");
    }, [ref, dropzoneOptions.disabled, isDragAccept, isDragReject]);
}
