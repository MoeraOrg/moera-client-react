import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import ReactAvatarEditor, { useAvatarEditor } from 'react-avatar-editor';
import Dropzone, { ErrorCode, type FileRejection } from 'react-dropzone';
import cx from 'classnames';
import { useTranslation } from 'react-i18next';

import { ClientState } from "state/state";
import { getNodeRootPage } from "state/node/selectors";
import { getSetting } from "state/settings/selectors";
import { profileAvatarCreate, profileCloseAvatarEditDialog, profileImageUpload } from "state/profile/actions";
import { useDispatcher } from "ui/hook";
import { ACCEPTED_IMAGE_TYPES } from "ui/image-types";
import { Button, ModalDialog } from "ui/control";
import avatarPlaceholder from "ui/control/avatar.jpg";
import { Icon, msUpload } from "ui/material-symbols";
import Rotate from "ui/settings/profile/avatar/Rotate";
import AvatarShape from "ui/settings/profile/avatar/AvatarShape";
import Scale from "ui/settings/profile/avatar/Scale";
import "./AvatarEditDialog.css";

export default function AvatarEditDialog() {
    const imageUploading = useSelector((state: ClientState) => state.profile.avatarEditDialog.imageUploading);
    const imageUploadProgress = useSelector((state: ClientState) => state.profile.avatarEditDialog.imageUploadProgress);
    const imageId = useSelector((state: ClientState) => state.profile.avatarEditDialog.imageId);
    const path = useSelector((state: ClientState) => state.profile.avatarEditDialog.path);
    const width = useSelector((state: ClientState) => state.profile.avatarEditDialog.width);
    const height = useSelector((state: ClientState) => state.profile.avatarEditDialog.height);
    const orientation = useSelector((state: ClientState) => state.profile.avatarEditDialog.orientation);
    const creating = useSelector((state: ClientState) => state.profile.avatarEditDialog.avatarCreating);
    const rootPage = useSelector(getNodeRootPage);
    const shapeDefault = useSelector((state: ClientState) => getSetting(state, "avatar.shape.default") as string);
    const dispatch = useDispatcher();
    const {t} = useTranslation();

    const domFile = useRef<HTMLInputElement>(null);
    const {ref, getCroppingRect} = useAvatarEditor();
    const [readyImageId, setReadyImageId] = useState<string | null>(null);
    const imageReady = imageId != null && imageId === readyImageId;
    const [scale, setScale] = useState<number>(1);
    const [rotate, setRotate] = useState<number>(0);
    const [shape, setShape] = useState<string>("circle");

    const getScaleMax = useCallback(() =>
        width != null && height != null ? Math.min(width, height) / 100 : 2,
        [width, height]);

    const updateScale = useCallback((value: number) =>
        setScale(Math.max(Math.min(value, getScaleMax()), 1)),
        [getScaleMax]);

    useEffect(() => {
        setShape(shapeDefault);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // 'shapeDefault' is missing on purpose

    useEffect(() => {
        setScale(1);
        setRotate(0);
    }, [imageId]);

    const onUploadClick = () => {
        if (domFile.current != null) {
            domFile.current.click();
        }
    }

    const imageUpload = (files: {[index: number]: File, length: number}) => {
        if (files.length > 0) {
            dispatch(profileImageUpload(files[0]));
        }
    }

    const onFileChange = () => {
        if (domFile.current?.files != null) {
            imageUpload(domFile.current?.files);
        }
    }

    const onDrop = (files: File[], rejections: FileRejection[]) => {
        const tooMany = rejections.some(({errors}) => errors.some(error => error.code === ErrorCode.TooManyFiles));
        if (!tooMany) {
            imageUpload(files);
        }
    }

    const onRotateChange = (value: number) =>
        setRotate(value);

    const onShapeChange = (value: string) =>
        setShape(value);

    const onCreateClick = () => {
        const clip = getCroppingRect();
        if (!imageReady || clip == null || width == null || height == null) {
            return;
        }

        const imageWidth = isSwapAxes(orientation) ? height : width;
        const imageHeight = isSwapAxes(orientation) ? width : height;
        dispatch(profileAvatarCreate({
            mediaId: imageId,
            clipX: Math.round(clip.x * imageWidth),
            clipY: Math.round(clip.y * imageHeight),
            clipSize: Math.round(clip.width * imageWidth),
            avatarSize: 200,
            rotate,
            shape
        }));
    }

    const onClose = () => dispatch(profileCloseAvatarEditDialog());

    return (
        <ModalDialog
            title={t("create-avatar")}
            className="avatar-edit-dialog"
            expand
            onClose={onClose}
        >
            <div className="modal-body">
                <div className="tools">
                    <Rotate value={rotate} onChange={onRotateChange}/>
                    <AvatarShape value={shape} onChange={onShapeChange}/>
                </div>
                <Dropzone onDrop={onDrop} noClick noKeyboard noPaste accept={ACCEPTED_IMAGE_TYPES} maxFiles={1}>
                    {({getRootProps, getInputProps, isDragAccept, isDragReject}) => (
                        <div {...getRootProps({
                            className: cx("editor", {"drag-accept": isDragAccept, "drag-reject": isDragReject})
                        })}>
                            <ReactAvatarEditor
                                key={imageId}
                                ref={ref}
                                image={path ? `${rootPage}/media/${path}` : avatarPlaceholder}
                                onImageReady={() => setReadyImageId(imageId)}
                                width={200}
                                height={200}
                                border={50}
                                color={[255, 255, 255, 0.8]}
                                borderRadius={shape === "circle" ? 100 : 10}
                                scale={scale}
                                enableWheelZoom
                                onRequestScaleChange={updateScale}
                                rotate={rotate}
                            />
                            <input {...getInputProps()}/>
                        </div>
                    )}
                </Dropzone>
                <Scale max={getScaleMax()} value={scale} onChange={updateScale}/>
                <Button
                    variant={imageId ? "outline-secondary" : "primary"}
                    className="upload"
                    loading={imageUploading}
                    onClick={onUploadClick}
                >
                    <Icon icon={msUpload} size="1.5em"/>&nbsp;&nbsp;
                    {imageUploadProgress == null
                        ? t("upload-image")
                        : t("uploading-file", {progress: imageUploadProgress})
                    }
                </Button>
                <input type="file" accept="image/*" ref={domFile} onChange={onFileChange}/>
            </div>
            <div className="modal-footer">
                <Button variant="secondary" onClick={onClose}>{t("cancel")}</Button>
                <Button
                    variant="primary"
                    type="submit"
                    loading={creating}
                    disabled={!imageReady}
                    onClick={onCreateClick}
                >
                    {t("create")}
                </Button>
            </div>
        </ModalDialog>
    );
}

function isSwapAxes(orientation: number | null): boolean {
    return orientation != null && orientation >= 5 && orientation <= 8;
}
