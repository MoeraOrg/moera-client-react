import { Node } from "api";
import { mediaUpload } from "state/mediaupload/media-upload";
import { EventAction, MediaCompressedEvent } from "api/events";
import { WithContext } from "state/action-types";
import { dispatch, select } from "state/store-sagas";
import { isHomeNode } from "state/home/selectors";
import { remoteMediaLoaded } from "state/remotemedia/actions";
import { RichTextEditorMediaRenameAction, RichTextEditorMediaUploadAction } from "state/richtexteditor/actions";
import { errorThrown } from "state/error/actions";
import { saga } from "state/saga";
import { getSettingNode } from "state/settings/selectors";
import { uiEventMediaCompressed } from "ui/ui-events";
import { localMediaToLeasedRemoteMediaInfo } from "ui/control/richtexteditor";
import { absoluteNodeName, REL_HOME } from "util/rel-node-name";
import { MediaWithCaption } from "util/media-with-caption";

export default [
    saga("RICH_TEXT_EDITOR_MEDIA_UPLOAD", null, richTextEditorMediaUploadSaga),
    saga("RICH_TEXT_EDITOR_MEDIA_RENAME", null, richTextEditorMediaRenameSaga),
    saga("EVENT_HOME_MEDIA_COMPRESSED", null, eventHomeMediaCompressedSaga),
];

async function eventHomeMediaCompressedSaga(action: WithContext<EventAction<MediaCompressedEvent>>): Promise<void> {
    const {originalMediaId, originalMediaHash, media} = action.payload;

    document.dispatchEvent(uiEventMediaCompressed(originalMediaId, originalMediaHash, media));
}

async function richTextEditorMediaUpload(
    action: WithContext<RichTextEditorMediaUploadAction>, index: number
): Promise<void> {
    const {
        nodeName, files, compress, onSuccess, onProgress, onFailure, androidUpload, captionSrc, captionSrcFormat
    } = action.payload;
    const {homeOwnerName} = action.context;

    if (homeOwnerName == null) {
        onFailure(index);
        return;
    }

    const targetNodeName = absoluteNodeName(nodeName, action.context);
    const atHome = select(state => isHomeNode(state, targetNodeName));
    const mediaMaxSize = select(state => getSettingNode(state, "media.max-size") as number);
    const uploadChunkSize = select(state => getSettingNode(state, "media.upload.max-chunk-size") as number);

    const mediaFile = await mediaUpload(
        action, mediaMaxSize, files[index], compress, uploadChunkSize, androidUpload,
        (loaded: number, total: number) => onProgress(index, loaded, total)
    );
    if (mediaFile != null) {
        const caption = captionSrc
            ? {
                mediaId: mediaFile.id,
                captionSrc,
                captionSrcFormat: captionSrcFormat ?? "markdown",
            }
            : undefined;
        let mediaFileWithCaption: MediaWithCaption;
        if (atHome) {
            mediaFileWithCaption = new MediaWithCaption(mediaFile, undefined, undefined, caption);
        } else {
            const lease = await Node.createMediaLease(
                action, REL_HOME, {nodeName: targetNodeName, mediaId: mediaFile.id}
            );
            const remoteMedia = localMediaToLeasedRemoteMediaInfo(mediaFile, homeOwnerName, lease.id);
            if (remoteMedia != null) {
                dispatch(remoteMediaLoaded(remoteMedia.nodeName, remoteMedia.mediaId, mediaFile).causedBy(action));
            }
            mediaFileWithCaption = new MediaWithCaption(undefined, remoteMedia, undefined, caption);
        }
        onSuccess(index, mediaFileWithCaption);
    } else {
        onFailure(index);
    }
}

function richTextEditorMediaUploadSaga(action: WithContext<RichTextEditorMediaUploadAction>): void {
    for (let i = 0; i < action.payload.files.length; i++) {
        void richTextEditorMediaUpload(action, i).catch(error => {
            action.payload.onFailure(i);
            dispatch(errorThrown(error));
        });
    }
}

async function richTextEditorMediaRenameSaga(action: WithContext<RichTextEditorMediaRenameAction>): Promise<void> {
    const {id, title, onSuccess, onFailure} = action.payload;
    try {
        const media = await Node.updatePrivateMediaInfo(action, REL_HOME, id, {title});
        onSuccess(media);
    } catch (e) {
        onFailure();
        dispatch(errorThrown(e));
    }
}
