import { FormikBag, FormikErrors } from 'formik';
import deepEqual from 'react-fast-compare';

import {
    ANONYMOUS_NODE_NAME,
    AvatarImage,
    CommentInfo,
    CommentSourceText,
    CommentText,
    DraftInfo,
    MediaToAttach,
    SourceFormat
} from "api";
import { dispatch } from "state/store-sagas";
import { commentPost } from "state/detailedposting/actions";
import {
    attachmentsToMedia,
    bodyToLinkPreviews,
    draftAttachmentsToMedia,
    mediaIsCompressionPending,
    mediaToAttachment,
    mediaToCaptions,
    mediaToCaptionsText,
    RichTextLinkPreviewsValue,
    RichTextValue
} from "ui/control/richtexteditor";
import { Scripture } from "ui/control/richtexteditor/visual/scripture";
import { isScriptureEmpty } from "ui/control/richtexteditor/visual/scripture-editor";
import { htmlToScripture } from "ui/control/richtexteditor/visual/scripture-html";
import { toAvatarDescription } from "util/avatar";
import { isHtmlEmpty } from "util/html";
import { MediaWithCaption } from "util/media-with-caption";
import { newIdempotencyKey } from "util/ui";

interface PropsToValuesProps {
    comment: CommentInfo | null;
    draft: DraftInfo | null;
    nodeName: string | null;
    homeOwnerName: string | null;
    avatarDefault: AvatarImage | null;
    ownerFullNameDefault: string | null;
    sourceFormatDefault: SourceFormat;
}

interface ValuesToCommentTextProps {
    ownerName: string | null;
    ownerFullName: string | null;
    ownerSourceUri: string | null;
    ownerGender: string | null;
    smileysEnabled: boolean;
    sourceFormatDefault: SourceFormat;
    reactionsPositiveDefault: string;
    reactionsNegativeDefault: string;
    repliedToId: string | null;
}

export interface CommentComposeValues {
    idempotencyKey: string;
    avatar: AvatarImage | null;
    ownerFullName: string;
    body: RichTextValue;
    bodyUrls: string[];
    linkPreviews: RichTextLinkPreviewsValue;
}

export function valuesToCommentText(values: CommentComposeValues, props: ValuesToCommentTextProps): CommentText | null {
    return {
        ownerName: props.ownerName ?? ANONYMOUS_NODE_NAME,
        ownerFullName: values.ownerFullName || props.ownerFullName,
        ownerSourceUri: props.ownerName != null ? props.ownerSourceUri : null,
        ownerGender: props.ownerGender,
        ownerAvatar: toAvatarDescription(values.avatar),
        bodySrc: JSON.stringify({
            text: values.body.toText(props.smileysEnabled),
            linkPreviews: values.linkPreviews.previews
        }),
        bodySrcFormat: props.sourceFormatDefault,
        media: (values.body.orderedMediaList() ?? []).concat(values.linkPreviews.media).map(mediaToAttachment),
        rejectedReactions: {positive: props.reactionsPositiveDefault, negative: props.reactionsNegativeDefault},
        repliedToId: props.repliedToId
    };
}

function valuesToCommentSourceText(values: CommentComposeValues, props: ValuesToCommentTextProps): CommentSourceText {
    const media = (values.body.orderedMediaList() ?? []).concat(values.linkPreviews.media);
    return {
        ownerFullName: values.ownerFullName || props.ownerFullName,
        ownerSourceUri: props.ownerName != null ? props.ownerSourceUri : null,
        ownerAvatar: toAvatarDescription(values.avatar),
        bodySrc: JSON.stringify({
            text: values.body.toText(props.smileysEnabled),
            linkPreviews: values.linkPreviews.previews
        }),
        bodySrcFormat: props.sourceFormatDefault,
        media: media.map(mediaToAttachment),
        mediaCaptions: mediaToCaptionsText(media),
        rejectedReactions: {positive: props.reactionsPositiveDefault, negative: props.reactionsNegativeDefault},
        repliedToId: props.repliedToId
    };
}

function isCommentContentEmpty(
    text: string | Scripture | null | undefined,
    media: (MediaWithCaption | null)[] | MediaToAttach[] | null | undefined
): boolean {
    const textEmpty = typeof text === "string" ? isHtmlEmpty(text) : isScriptureEmpty(text);
    const mediaEmpty = media == null || media.length === 0;
    return textEmpty && mediaEmpty;
}

export function areValuesEmpty(values: CommentComposeValues): boolean {
    return isCommentContentEmpty(values.body.value, values.body.media);
}

export function areImagesUploaded(values: CommentComposeValues): boolean {
    return values.body.media == null || values.body.media.every(media => media != null);
}

export function isCommentTextEmpty(commentText: CommentText): boolean {
    const {text} = commentText.bodySrc != null ? JSON.parse(commentText.bodySrc) : {text: null};
    return isCommentContentEmpty(text, commentText.media);
}

export function isCommentTextChanged(commentText: CommentText, comment: CommentInfo | null) {
    if (comment == null) {
        return !isCommentTextEmpty(commentText);
    }
    if (commentText.bodySrc == null || comment.bodySrc == null) {
        return (commentText.bodySrc == null) !== (comment.bodySrc == null);
    }
    const {text, linkPreviews} = JSON.parse(commentText.bodySrc);
    const {text: prevText, linkPreviews: prevLinkPreviews} = comment.bodySrc;
    if (text !== prevText || !deepEqual(linkPreviews ?? [], prevLinkPreviews ?? [])) {
        return true;
    }
    const media = commentText.media != null
        ? commentText.media.map(ma => [
            ma.localMediaId ?? ma.remoteMedia?.mediaId,
            ma.localMediaId != null ? null : ma.remoteMedia?.title ?? null
        ])
        : [];
    const prevMedia = comment.media != null
        ? comment.media.map(ma => [
            ma.media?.id ?? ma.remoteMedia?.id,
            ma.media?.title ?? ma.remoteMedia?.title ?? null
        ])
        : [];
    return !deepEqual(media, prevMedia);
}

export interface CommentComposeProps extends PropsToValuesProps, ValuesToCommentTextProps {
    formId: number | null;
    receiverPostingId: string | null;
    connectedToHome: boolean;
}

export const commentComposeLogic = {

    mapPropsToValues(props: PropsToValuesProps): CommentComposeValues {
        const avatar = props.draft != null
            ? props.draft.ownerAvatar ?? null
            : props.comment != null ? props.comment.ownerAvatar ?? null : props.avatarDefault;
        const ownerFullName = props.draft != null
            ? props.draft.ownerFullName ?? ""
            : props.comment?.ownerFullName ?? props.ownerFullNameDefault ?? "";
        let media = props.draft != null && props.homeOwnerName != null
            ? draftAttachmentsToMedia(
                props.draft.media,
                props.comment?.media,
                props.draft?.mediaCaptions ?? null,
                props.nodeName,
                props.homeOwnerName
            )
            : attachmentsToMedia(props.comment?.media);
        const bodyFormat = props.draft != null
                ? props.draft.bodySrcFormat ?? "markdown"
                : props.comment != null ? props.comment.bodySrcFormat ?? "markdown" : props.sourceFormatDefault;
        let body: string | Scripture;
        body = props.draft != null
            ? props.draft.bodySrc?.text ?? ""
            : props.comment != null ? props.comment.bodySrc?.text ?? "" : "";
        if (bodyFormat === "html/visual") {
            body = htmlToScripture(body, false, media);
        }

        const linkPreviewsInfo = props.draft != null
            ? props.draft.bodySrc?.linkPreviews ?? []
            : props.comment != null ? props.comment.bodySrc?.linkPreviews ?? [] : [];
        let linkPreviews, bodyUrls;
        [linkPreviews, bodyUrls, media] = bodyToLinkPreviews(body, linkPreviewsInfo, media);

        return {
            idempotencyKey: newIdempotencyKey(),
            avatar,
            ownerFullName,
            body: new RichTextValue(body, bodyFormat, media),
            bodyUrls,
            linkPreviews
        };
    },

    validate: (values: CommentComposeValues, props: CommentComposeProps): FormikErrors<CommentComposeValues> => {
        const errors: FormikErrors<CommentComposeValues> = {};

        if (!props.connectedToHome && !values.ownerFullName.trim()) {
            errors.ownerFullName = "must-not-empty";
        }

        return errors;
    },

    handleSubmit(values: CommentComposeValues, formik: FormikBag<CommentComposeProps, CommentComposeValues>): void {
        formik.setStatus("submitted");
        const commentText = valuesToCommentText(values, formik.props);
        const commentSourceText = valuesToCommentSourceText(values, formik.props);
        if (formik.props.receiverPostingId != null && commentText != null) {
            dispatch(commentPost(
                formik.props.receiverPostingId,
                formik.props.comment?.id ?? null,
                commentText,
                commentSourceText,
                mediaToCaptions(values.body.media),
                mediaIsCompressionPending(values.body.media, formik.props.comment?.media),
                formik.props.formId,
                values.idempotencyKey
            ));
        }
        formik.setSubmitting(false);
    }

};
