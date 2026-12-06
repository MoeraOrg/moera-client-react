import React from 'react';
import { createPortal } from 'react-dom';
import { DragDropProvider, DragEndEvent, DragOverlay } from '@dnd-kit/react';
import cx from 'classnames';

import { RichTextValue } from "ui/control/richtexteditor";
import { useRichTextEditorMedia } from "ui/control/richtexteditor/media/rich-text-editor-media-context";
import { SortableUploadedImage } from "ui/control/richtexteditor/media/UploadedImage";
import AttachedImage from "ui/control/richtexteditor/media/AttachedImage";
import { getSortableReorder, sortableSensors } from "ui/control/sortable";
import { mediaHashesExtract } from "util/media-images";
import { RelNodeName } from "util/rel-node-name";
import { notNull } from "util/misc";
import "./RichTextEditorImageList.css";

interface Props {
    value: RichTextValue;
    className?: string;
    nodeName: RelNodeName | string;
    noEmbeddedMedia?: boolean | null;
}

export default function RichTextEditorImageList({value, className, nodeName, noEmbeddedMedia}: Props) {
    const {reorderMedia} = useRichTextEditorMedia();

    if (value.media == null || value.media.length === 0) {
        return null;
    }

    const embedded = mediaHashesExtract(value.value);
    const mediaList = value.media
        .filter(notNull)
        .filter(media => !media.attachment)
        .filter(media => !embedded.has(media.hash ?? ""));

    const onDragEnd = (event: DragEndEvent) => {
        const reorder = getSortableReorder(event, mediaList, media => media.mediaId);
        if (reorder != null) {
            reorderMedia(...reorder);
        }
    };

    return (
        <DragDropProvider sensors={sortableSensors} onDragEnd={onDragEnd}>
            {mediaList.length > 0 &&
                <div className={cx("rich-text-editor-image-list", className)}>
                    {mediaList.map((media, index) =>
                        <SortableUploadedImage
                            key={media.mediaId}
                            media={media}
                            index={index}
                            nodeName={nodeName}
                            noEmbeddedMedia={noEmbeddedMedia}
                        />
                    )}
                </div>
            }
            {createPortal(
                <DragOverlay className="rich-text-editor-uploaded-image" style={{zIndex: 1080}} dropAnimation={null}>
                    {source => {
                        const media = mediaList.find(media => media.mediaId === source.id);
                        return media != null && <AttachedImage media={media} nodeName={nodeName} dragging/>;
                    }}
                </DragOverlay>,
                document.querySelector("#modal-root")!
            )}
        </DragDropProvider>
    );
}
