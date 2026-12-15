import { ClipboardEvent, DragEvent, DragEventHandler, Ref } from 'react';
import { useDropzone } from 'react-dropzone';
import composeRefs from '@seznam/compose-react-refs';
import cx from 'classnames';

import { useRichTextEditorMedia } from "ui/control/richtexteditor/media/rich-text-editor-media-context";

function filesOnly(handler?: DragEventHandler<HTMLElement>) {
    return (event: DragEvent<HTMLElement>) => {
        const {types, items} = event.dataTransfer;
        if (types.includes("Files") || Array.from(items).some(item => item.kind === "file")) {
            handler?.(event);
        }
    };
}

export function useEditorDropzone<T extends HTMLElement>(ref: Ref<T>, className?: string) {
    const {dropzoneOptions} = useRichTextEditorMedia();
    const {getRootProps, isDragAccept, isDragReject} = useDropzone({
        ...dropzoneOptions,
        preventDropOnDocument: false
    });
    const {ref: rootRef, onDragEnter, onDragOver, onDragLeave, onDrop, onPaste} = getRootProps();

    return {
        ref: composeRefs<T>(ref, rootRef),
        className: cx(className, {"drag-accept": isDragAccept, "drag-reject": isDragReject}),
        onDragEnter: filesOnly(onDragEnter),
        onDragOver: filesOnly(onDragOver),
        onDragLeave,
        onDrop: filesOnly(onDrop),
        // Slate uses defaultPrevented when a custom handler returns void.
        onPaste: (event: ClipboardEvent<T>) => {
            onPaste?.(event);
        }
    };
}
