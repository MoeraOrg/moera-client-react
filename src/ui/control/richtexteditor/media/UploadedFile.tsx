import React from 'react';
import { useSelector } from 'react-redux';
import { useSortable } from '@dnd-kit/react/sortable';
import cx from 'classnames';
import { useTranslation } from 'react-i18next';

import { getHomeOwnerName } from "state/home/selectors";
import { isAtHomeNode } from "state/node/selectors";
import { DropdownMenu } from "ui/control";
import { useRichTextEditorMedia } from "ui/control/richtexteditor/media/rich-text-editor-media-context";
import { formatFileSize } from "util/info-quantity";
import { MediaWithCaption } from "util/media-with-caption";
import { mediaFileName } from "util/media-images";
import { REL_CURRENT } from "util/rel-node-name";

interface Props {
    media: MediaWithCaption;
    index: number;
}

export default function UploadedFile({media, index}: Props) {
    const atHomeNode = useSelector(isAtHomeNode);
    const homeOwnerName = useSelector(getHomeOwnerName);

    const {ref, isDragSource} = useSortable({id: media.mediaId ?? "", index});
    const {deleteMedia, renameMedia} = useRichTextEditorMedia();
    const {t} = useTranslation();

    const onRename = () => {
        if (!isDragSource && media.mediaId != null) {
            renameMedia(media.mediaId, media.title ?? "");
        }
    }

    const fileName = mediaFileName(media);
    const fileLabel = media.size != null ? `${fileName}, ${formatFileSize(media.size)}` : fileName;

    return (
        <div className={cx("attached-file", {"dragged": isDragSource})} ref={ref}>
            <DropdownMenu items={[
                {
                    title: t("rename"),
                    nodeName: REL_CURRENT,
                    href: "/",
                    onClick: onRename,
                    show: (atHomeNode && media.media != null) || media.remoteMedia?.nodeName === homeOwnerName
                },
                {
                    divider: true
                },
                {
                    title: t("delete"),
                    nodeName: REL_CURRENT,
                    href: "/",
                    onClick: () => media.mediaId && deleteMedia(media.mediaId),
                    show: true
                }
            ]} menuContainer={document.getElementById("modal-root")} disabled={isDragSource}/>
            <div className="file-name" onClick={onRename}>{fileLabel}</div>
        </div>
    );
}
