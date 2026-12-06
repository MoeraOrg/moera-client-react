import React from 'react';
import { Feedback } from '@dnd-kit/dom';
import { DragDropProvider, DragEndEvent } from '@dnd-kit/react';
import cx from 'classnames';

import { RichTextValue } from "ui/control/richtexteditor";
import { useRichTextEditorMedia } from "ui/control/richtexteditor/media/rich-text-editor-media-context";
import UploadedFile from "ui/control/richtexteditor/media/UploadedFile";
import { getSortableReorder, sortableSensors } from "ui/control/sortable";
import { notNull } from "util/misc";

interface Props {
    value: RichTextValue;
    className?: string;
}

const fileDragFeedback = Feedback.configure({dropAnimation: null});

export default function RichTextEditorFileList({value, className}: Props) {
    const {reorderMedia} = useRichTextEditorMedia();

    if (value.media == null || value.media.length === 0) {
        return null;
    }

    const mediaList = value.media
        .filter(notNull)
        .filter(media => media.attachment);

    const onDragEnd = (event: DragEndEvent) => {
        const reorder = getSortableReorder(event, mediaList, media => media.mediaId);
        if (reorder != null) {
            reorderMedia(...reorder);
        }
    };

    return (
        <DragDropProvider
            sensors={sortableSensors}
            onDragEnd={onDragEnd}
            plugins={defaults => defaults.map(plugin => plugin === Feedback ? fileDragFeedback : plugin)}
        >
            {mediaList.length > 0 &&
                <div className={cx("rich-text-editor-file-list", className)}>
                    {mediaList.map((media, index) =>
                        <UploadedFile key={media.mediaId} media={media} index={index}/>
                    )}
                </div>
            }
        </DragDropProvider>
    );
}
