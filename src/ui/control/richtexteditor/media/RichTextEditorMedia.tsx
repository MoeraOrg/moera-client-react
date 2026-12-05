import React, { ReactNode, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useDropzone } from 'react-dropzone';
import { FormikContext } from 'formik';

import { MediaAttachment, MediaCaption, PostingFeatures, PrivateMediaFileInfo, SourceFormat } from "api";
import {
    isAndroidMedia,
    LocalMediaUploadSource,
    MediaUploadSource
} from "state/mediaupload/media-source";
import { ClientState } from "state/state";
import { errorThrown } from "state/error/actions";
import { getSetting, getSettingNode } from "state/settings/selectors";
import { richTextEditorMediaRename, richTextEditorMediaUpload } from "state/richtexteditor/actions";
import { useAndroidUploader, useDispatcher } from "ui/hook";
import * as Browser from "ui/browser";
import { UI_EVENT_MEDIA_COMPRESSED, UiEventMediaCompressed } from "ui/ui-events";
import {
    AttachmentType,
    OnInsertHandler,
    RichTextEditorMediaContext,
    UploadProgress
} from "ui/control/richtexteditor/media/rich-text-editor-media-context";
import { RichTextEditorDialogSubmit } from "ui/control/richtexteditor/dialog/rich-text-editor-dialog";
import { RichTextImageStandardSize } from "ui/control/richtexteditor/media/rich-text-image";
import RichTextImageDialog, { RichTextImageValues } from "ui/control/richtexteditor/media/RichTextImageDialog";
import RichTextCopyImageDialog, {
    RichTextCopyImageValues
} from "ui/control/richtexteditor/dialog/RichTextCopyImageDialog";
import RichTextRenameMediaDialog, {
    RichTextRenameMediaValues
} from "ui/control/richtexteditor/dialog/RichTextRenameMediaDialog";
import ImageEditDialog from "ui/imageeditdialog/ImageEditDialog";
import { MediaWithCaption } from "util/media-with-caption";
import { RelNodeName } from "util/rel-node-name";
import { extension, isImageType } from "util/mime-type";
import { arrayMove, notNull } from "util/misc";

interface UploadingFile extends UploadProgress {
    media: MediaWithCaption | null;
}

const isAllUploaded = (media: (MediaWithCaption | null)[]): media is MediaWithCaption[] =>
    media.every(v => v != null);

type ChangeHandler = (value: (MediaWithCaption | null)[]) => void;

interface Props {
    name?: string;
    value: (MediaWithCaption | null)[];
    features: PostingFeatures | null;
    nodeName: RelNodeName | string;
    noMedia?: boolean | null;
    disabled?: boolean;
    srcFormat: SourceFormat;
    draftId?: string | null;
    draftReady?: boolean;
    draftMedia?: MediaAttachment[] | null;
    onChange?: ChangeHandler;
    children: ReactNode;
}

export default function RichTextEditorMedia({
    name, value, features, nodeName, noMedia, disabled, srcFormat, draftId = null, draftReady = false, draftMedia,
    onChange, children
}: Props) {
    const mediaMaxSize = useSelector((state: ClientState) => getSettingNode(state, "media.max-size") as number);
    const compressImages = useSelector((state: ClientState) =>
        getSetting(state, "media.compress.default") as boolean
    );
    const imageEditDialogShow = useSelector((state: ClientState) => state.imageEditDialog.show);
    const dispatch = useDispatcher();

    const [attachmentType, setAttachmentType] = useState<AttachmentType>("image");
    const [batches] = useState(() => new Set<UploadingFile[]>());
    const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
    // Upload callbacks outlive the render that dispatched them.
    const valueRef = useRef(value);
    valueRef.current = value;
    const onChangeRef = useRef<ChangeHandler | undefined>(undefined);
    onChangeRef.current = onChange;

    const mediaChanged = useCallback((media: (MediaWithCaption | null)[]) => {
        valueRef.current = media;
        onChangeRef.current?.(media);
    }, []);

    const imageFormats = useMemo(() => features?.imageFormats.filter(isImageType) ?? [], [features]);
    const draftMediaIds = useMemo(
        () => draftMedia
            ?.map(attachment => attachment.media?.id ?? attachment.remoteMedia?.mediaId)
            .filter(notNull)
            ?? [],
        [draftMedia]
    );
    const androidUploader = useAndroidUploader({
        draftId,
        draftReady,
        draftMediaIds,
        stickerAccept: disabled || noMedia ? "" : imageFormats.filter(type => !type.includes("*")).join(","),
        onSelectedMedia: openUploadImages,
        onAttachMedia: files => uploadImages(files, false),
        onStickerError: error => dispatch(errorThrown(error))
    });

    useLayoutEffect(() => () => batches.clear(), [batches]);

    const {registerField, unregisterField} = useContext(FormikContext) ?? {};
    useEffect(() => {
        if (name && !noMedia && registerField != null) {
            const field = `${name}.media`;
            registerField(field, {validate: () => batches.size > 0 ? "uploading-files" : undefined});
            return () => unregisterField(field);
        }
    }, [batches, name, noMedia, registerField, unregisterField]);

    const onMediaCompressed = useCallback((event: UiEventMediaCompressed) => {
        const replaceMedia = (media: MediaWithCaption | null): MediaWithCaption | null => {
            if (media?.localMedia?.id !== event.detail.originalMediaId) {
                return media;
            }
            const caption = media.caption != null ? {...media.caption, mediaId: event.detail.media.id} : undefined;
            return new MediaWithCaption(event.detail.media, media.remoteMedia, undefined, caption);
        };

        for (const batch of batches) {
            for (const file of batch) {
                file.media = replaceMedia(file.media);
            }
        }
        mediaChanged(valueRef.current.map(replaceMedia));
    }, [batches, mediaChanged]);

    useEffect(() => {
        // @ts-ignore
        document.addEventListener(UI_EVENT_MEDIA_COMPRESSED, onMediaCompressed);
        return () => {
            // @ts-ignore
            document.removeEventListener(UI_EVENT_MEDIA_COMPRESSED, onMediaCompressed);
        }
    }, [onMediaCompressed]);

    function uploadImages(
        files: MediaUploadSource[],
        compress: boolean,
        onInsert?: OnInsertHandler,
        standardSize?: RichTextImageStandardSize,
        customWidth?: number | null,
        customHeight?: number | null,
        caption?: string
    ) {
        if (files.length === 0) {
            return;
        }
        const batch: UploadingFile[] = files.map(file => ({
            status: "loading", loaded: 0, total: typeof file === "string" ? 100 : file.size, media: null
        }));
        batches.add(batch);
        const refreshProgress = () => setUploadProgress([...batches].flat());
        refreshProgress();

        const update = (index: number, fields: Partial<UploadingFile>) => {
            if (!batches.has(batch)) {
                return;
            }
            batch[index] = {...batch[index], ...fields};
            if (fields.status == null || batch.some(file => file.status === "loading")) {
                refreshProgress();
                return;
            }
            batches.delete(batch);
            refreshProgress();

            const uploaded = batch.map(file => file.media);
            if (!isAllUploaded(uploaded)) {
                return;
            }

            const existing = new Set(valueRef.current.map(file => file?.mediaId));
            const additions = uploaded.filter(file => {
                if (existing.has(file.mediaId)) {
                    return false;
                }
                existing.add(file.mediaId);
                return true;
            });
            if (additions.length > 0) {
                mediaChanged(valueRef.current.concat(additions));
                onInsert?.(additions, standardSize ?? "large", customWidth, customHeight, caption);
            }
        };
        dispatch(richTextEditorMediaUpload(
            nodeName,
            files,
            androidUploader.upload,
            compress,
            (index, media) => update(index, {status: "success", media}),
            index => update(index, {status: "failure"}),
            (index, loaded, total) => update(index, {loaded, total}),
            null,
            srcFormat
        ));
    }

    const compressDefault = useRef<boolean>(compressImages);
    const onInsertRef = useRef<OnInsertHandler | undefined>(undefined);

    function openUploadImages(selectedFiles: LocalMediaUploadSource[]) {
        if (selectedFiles.length === 0) {
            return;
        }

        if (attachmentType === "file" && onInsertRef.current == null) {
            uploadImages(selectedFiles, false);
            return;
        }

        showImageDialog(
            true,
            selectedFiles,
            null,
            null,
            onInsertRef.current != null,
            null,
            (
                ok: boolean | null,
                {files, compress, standardSize, customWidth, customHeight, caption}: Partial<RichTextImageValues>
            ) => {
                showImageDialog(false);

                const onInsert = onInsertRef.current;
                onInsertRef.current = undefined;

                if (!ok || !files || files.length === 0) {
                    selectedFiles.filter(isAndroidMedia)
                        .forEach(file => androidUploader.discard(file.id));
                    return;
                }

                if (compress != null) {
                    compressDefault.current = compress;
                }
                uploadImages(
                    files, compress ?? compressDefault.current, onInsert, standardSize, customWidth, customHeight,
                    caption
                );
            }
        );
    }

    const mediaTypes = useMemo(
        () => Object.fromEntries(
            [...imageFormats, ...(features?.videoFormats ?? [])].map(format => [format, ["." + extension(format)]])
        ),
        [features, imageFormats]
    );
    const imagesOnly = attachmentType === "image" || onInsertRef.current != null;

    const {getRootProps, getInputProps, isDragAccept, isDragReject, open: openDropzone} =
        useDropzone({
            noClick: true,
            noKeyboard: true,
            accept: imagesOnly ? mediaTypes : undefined,
            disabled: imagesOnly && Object.keys(mediaTypes).length === 0,
            useFsAccessApi: !Browser.isDevMode(),
            onDrop: openUploadImages
        });

    const currentlyExpectingSelectionRef = useRef<(() => void) | null>(null);

    useEffect(() => () => currentlyExpectingSelectionRef.current?.(), []);

    const openLocalFiles = (onInsert?: OnInsertHandler) => {
        onInsertRef.current = onInsert;
        currentlyExpectingSelectionRef.current?.();
        currentlyExpectingSelectionRef.current = androidUploader.expectSelection();
        openDropzone?.();
    }

    const deleteMedia = (id: string) => {
        if (onChange != null && value != null) {
            const media = value.filter(v => v == null || v.mediaId !== id);
            onChange(media);
        }
    }

    const reorderMedia = (moveId: string, overId: string) => {
        if (onChange != null && value != null && moveId !== overId) {
            const index = value.findIndex(v => v != null && v.mediaId === moveId);
            const overIndex = value.findIndex(v => v != null && v.mediaId === overId);
            if (index == null || overIndex == null) {
                return;
            }
            const media = arrayMove(value, index, overIndex);
            onChange(media);
        }
    }

    const pasteMedia = (data: DataTransfer): boolean => {
        // clipboardData.items is array-like, not a real array, thus weird calling convention
        const imageItem: DataTransferItem = Array.prototype.find.call(
            data.items,
            ({kind, type}: DataTransferItem) =>
                kind === "file" && (attachmentType === "file" || imageFormats.includes(type))
        );

        if (imageItem) {
            const imageFile = imageItem.getAsFile();
            if (imageFile) {
                openUploadImages([imageFile]);
            }
            return true;
        }

        return false;
    }

    const [imageDialog, setImageDialog] = useState<boolean>(false);
    const [imageDialogFiles, setImageDialogFiles] = useState<LocalMediaUploadSource[] | null>(null);
    const [imageDialogMediaFiles, setImageDialogMediaFiles] = useState<MediaWithCaption[] | null>(null);
    const [imageDialogHref, setImageDialogHref] = useState<string | null>(null);
    const [imageDialogInsert, setImageDialogInsert] = useState<boolean>(false);
    const [imageDialogPrevValues, setImageDialogPrevValues] = useState<RichTextImageValues | null>(null);
    const [imageDialogOnSubmit, setImageDialogOnSubmit] =
        useState<RichTextEditorDialogSubmit<RichTextImageValues>>(() => () => {});

    const showImageDialog = (
        show: boolean, files: LocalMediaUploadSource[] | null = null, mediaFiles: MediaWithCaption[] | null = null,
        href: string | null = null, insert: boolean = false, prevValues: RichTextImageValues | null = null,
        onSubmit?: RichTextEditorDialogSubmit<RichTextImageValues>
    ) => {
        if (show) {
            setImageDialogFiles(files);
            setImageDialogMediaFiles(mediaFiles);
            setImageDialogHref(href);
            setImageDialogInsert(insert);
            setImageDialogPrevValues(prevValues);
            onSubmit && setImageDialogOnSubmit(() => onSubmit);
            setImageDialog(true);
        } else {
            setImageDialog(false);
        }
    }

    const [copyImageShow, setCopyImageShow] = useState<boolean>(false);

    const copyImage = () => {
        setCopyImageShow(true);
    }

    const submitCopyImage = (ok: boolean | null, values: Partial<RichTextCopyImageValues>) => {
        setCopyImageShow(false);
        if (!ok || !values.url) {
            return;
        }
        if (values.compress != null) {
            compressDefault.current = values.compress;
        }
        uploadImages([values.url], compressDefault.current);
    }

    const [renameMediaShow, setRenameMediaShow] = useState<boolean>(false);
    const [renameMediaId, setRenameMediaId] = useState<string>("");
    const [renameMediaTitle, setRenameMediaTitle] = useState<string>("");

    const renameMedia = (mediaId: string, title: string) => {
        setRenameMediaId(mediaId);
        setRenameMediaTitle(title);
        setRenameMediaShow(true);
    }

    const onRenameMediaSuccess = (info: PrivateMediaFileInfo) => {
        const media = (valueRef.current ?? []).map(m =>
            m == null || m.mediaId !== info.id ? m : m.withTitle(info.title)
        );
        mediaChanged(media);
    }

    const onRenameMediaFailure = () => {
    }

    const submitRenameMedia = (ok: boolean | null, values: Partial<RichTextRenameMediaValues>) => {
        setRenameMediaShow(false);
        if (ok && values.title != null) {
            dispatch(
                richTextEditorMediaRename(renameMediaId, values.title, onRenameMediaSuccess, onRenameMediaFailure)
            );
        }
    }

    const setMediaCaption = (mediaId: string, caption?: MediaCaption | null) => {
        if (onChange != null && value != null && caption != null) {
            const media = value.map(
                m => m == null || m.mediaId !== mediaId ? m : m.withCaption({...caption, mediaId})
            );
            onChange(media);
        }
    }

    return (
        <RichTextEditorMediaContext.Provider value={{
            bindStickerInput: androidUploader.bindStickerInput,
            getRootProps, isDragAccept, isDragReject, openLocalFiles, uploadProgress, deleteMedia, reorderMedia,
            pasteMedia, showImageDialog, copyImage, attachmentType, setAttachmentType, renameMedia, setMediaCaption,
            discardOpenFiles: androidUploader.discard
        }}>
            {children}
            <input {...getInputProps()}/>
            {imageDialog &&
                <RichTextImageDialog
                    files={imageDialogFiles}
                    mediaFiles={imageDialogMediaFiles}
                    href={imageDialogHref}
                    insert={imageDialogInsert}
                    nodeName={nodeName}
                    compressDefault={compressDefault.current}
                    mediaMaxSize={mediaMaxSize}
                    prevValues={imageDialogPrevValues}
                    onSubmit={imageDialogOnSubmit}
                />
            }
            {copyImageShow &&
                <RichTextCopyImageDialog
                    compressDefault={compressDefault.current}
                    onSubmit={submitCopyImage}
                />
            }
            {renameMediaShow &&
                <RichTextRenameMediaDialog
                    title={renameMediaTitle}
                    onSubmit={submitRenameMedia}
                />
            }
            {!noMedia && imageEditDialogShow && <ImageEditDialog/>}
        </RichTextEditorMediaContext.Provider>
    );
};
