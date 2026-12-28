import { fromUnixTime, getUnixTime, isEqual } from 'date-fns';
import { FormikBag } from 'formik';
import deepEqual from 'react-fast-compare';

import {
    AvatarImage,
    CLIENT_SETTINGS_PREFIX,
    FeedReference,
    MediaToAttach,
    PostingFeatures,
    PostingInfo,
    PostingSourceText,
    PostingText,
    PrincipalValue,
    SourceFormat,
    StoryAttributes
} from "api";
import type { SharedTextType } from "api/android/types";
import { dispatch } from "state/store-sagas";
import { composePost } from "state/compose/actions";
import { DraftPostingInfo, ExtDraftInfo } from "state/compose/state";
import { settingsUpdate } from "state/settings/actions";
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
import { htmlToScripture, normalizeDocument } from "ui/control/richtexteditor/visual/scripture-html";
import { htmlToMarkdown } from "ui/control/richtexteditor/markdown/markdown-html";
import { isScriptureEmpty } from "ui/control/richtexteditor/visual/scripture-editor";
import { replaceSmileys } from "util/text";
import { htmlToLinefeeds, isHtmlEmpty, plainTextToHtml, safeImportHtml } from "util/html";
import { MediaWithCaption } from "util/media-with-caption";
import { newIdempotencyKey } from "util/ui";

export interface ValuesToPostingTextProps {
    gender: string | null;
    ownerSourceUri: string | null;
    postingId: string | null;
    features: PostingFeatures | null;
    smileysEnabled: boolean;
    newsFeedEnabled: boolean;
    avatarShapeDefault: string;
}

export interface PostingComposeProps extends ValuesToPostingTextProps {
    autoFocus?: boolean;
    maxHeight?: string;
    nodeName: string | null;
    homeOwnerName: string | null;
    avatarDefault: AvatarImage | null;
    fullNameDefault: string | null;
    posting: DraftPostingInfo | null;
    draft: ExtDraftInfo | null;
    sharedSubject: string | null;
    sharedText: string | null;
    sharedTextType: SharedTextType | null;
    sharedTextNoLinkPreviews: boolean;
    visibilityDefault: PrincipalValue,
    commentsVisibilityDefault: PrincipalValue,
    commentAdditionDefault: PrincipalValue,
    commentTrustDefault: PrincipalValue,
    commentsHideDefault: boolean,
    reactionsEnabledDefault: boolean,
    reactionsNegativeEnabledDefault: boolean,
    reactionsPositiveDefault: string,
    reactionsNegativeDefault: string,
    reactionsVisibleDefault: boolean,
    reactionTotalsVisibleDefault: boolean,
    sharingsVisibleDefault: boolean,
    totalSharingsVisibleDefault: boolean,
    sourceFormatDefault: SourceFormat
}

export interface PostingComposeValues {
    idempotencyKey: string;
    avatar: AvatarImage | null;
    fullName: string | null;
    subject: string | null;
    body: RichTextValue;
    bodyUrls: string[];
    linkPreviews: RichTextLinkPreviewsValue;
    bodyFormat: SourceFormat;
    viewPrincipal: PrincipalValue;
    publishAtDefault: Date;
    publishAt: Date;
    viewCommentsPrincipal: PrincipalValue;
    viewCommentsPrincipalDefault: PrincipalValue;
    addCommentPrincipal: PrincipalValue;
    addCommentPrincipalDefault: PrincipalValue;
    trustCommentPrincipal: PrincipalValue;
    trustCommentPrincipalDefault: PrincipalValue;
    hideComments: boolean;
    hideCommentsDefault: boolean;
    reactionsEnabled: boolean;
    reactionsEnabledDefault: boolean;
    reactionsNegativeEnabled: boolean;
    reactionsNegativeEnabledDefault: boolean;
    reactionsPositiveDefault: string;
    reactionsPositive: string;
    reactionsNegativeDefault: string;
    reactionsNegative: string;
    reactionsVisibleDefault: boolean;
    reactionsVisible: boolean;
    reactionTotalsVisibleDefault: boolean;
    reactionTotalsVisible: boolean;
    sharingsVisibleDefault: boolean;
    sharingsVisible: boolean;
    totalSharingsVisibleDefault: boolean;
    totalSharingsVisible: boolean;
    updateImportant: boolean;
    updateDescription: string;
}

const getPublishAt = (publications: FeedReference[] | null | undefined): Date | null =>
    publications != null && publications.length > 0 ? fromUnixTime(publications[0].publishedAt) : null;

function getSharedText(props: PostingComposeProps, format: SourceFormat): string {
    if (props.sharedText == null) {
        return "";
    }

    if (props.sharedTextType === "html") {
        switch (format) {
            case "plain-text":
                return htmlToLinefeeds(props.sharedText);
            case "markdown":
                return htmlToMarkdown(safeImportHtml(props.sharedText));
            default:
                return safeImportHtml(props.sharedText);
        }
    } else {
        switch (format) {
            case "plain-text":
            case "markdown":
                return props.sharedText;
            default:
                return plainTextToHtml(props.sharedText);
        }
    }
}

const replaceSmileysIfNeeded = (enabled: boolean, text: string): string =>
    (enabled ? replaceSmileys(text) : text).trim();

function buildPublications(values: PostingComposeValues, props: ValuesToPostingTextProps): StoryAttributes[] | null {
    if (props.postingId != null) {
        return null;
    }
    const publishAt = !isEqual(values.publishAt, values.publishAtDefault) ? getUnixTime(values.publishAt) : null;
    const publications: StoryAttributes[] = [{feedName: "timeline", publishAt, viewed: true, read: true}];
    if (props.newsFeedEnabled) {
        publications.push({feedName: "news", publishAt, viewed: true, read: true});
    }
    return publications;
}

export const valuesToPostingText = (values: PostingComposeValues, props: ValuesToPostingTextProps): PostingText => ({
    ownerFullName: values.fullName,
    ownerSourceUri: props.ownerSourceUri,
    ownerGender: props.gender,
    ownerAvatar: values.avatar ? {
        mediaId: values.avatar.mediaId,
        shape: values.avatar.shape ?? props.avatarShapeDefault
    } : null,
    bodySrc: JSON.stringify({
        subject: props.features?.subjectPresent
            ? replaceSmileysIfNeeded(props.smileysEnabled, values.subject ?? "")
            : null,
        text: values.body.toText(props.smileysEnabled),
        linkPreviews: values.linkPreviews.previews
    }),
    bodySrcFormat: values.bodyFormat,
    media: (values.body.orderedMediaList() ?? []).concat(values.linkPreviews.media).map(mediaToAttachment),
    rejectedReactions: {positive: values.reactionsPositive, negative: values.reactionsNegative},
    publications: buildPublications(values, props),
    updateInfo: {
        important: values.updateImportant,
        description: values.updateDescription
    },
    operations: valuesToPostingOperations(values),
    commentOperations: {
        view: values.hideComments ? "private" : "unset"
    }
});

const valuesToPostingSourceText = (values: PostingComposeValues, props: ValuesToPostingTextProps): PostingSourceText => {
    const media = (values.body.orderedMediaList() ?? []).concat(values.linkPreviews.media);
    return ({
        ownerFullName: values.fullName,
        ownerSourceUri: props.ownerSourceUri,
        ownerAvatar: values.avatar ? {
            mediaId: values.avatar.mediaId,
            shape: values.avatar.shape ?? props.avatarShapeDefault
        } : null,
        bodySrc: JSON.stringify({
            subject: props.features?.subjectPresent
                ? replaceSmileysIfNeeded(props.smileysEnabled, values.subject ?? "")
                : null,
            text: values.body.toText(props.smileysEnabled),
            linkPreviews: values.linkPreviews.previews
        }),
        bodySrcFormat: values.bodyFormat,
        media: media.map(mediaToAttachment),
        mediaCaptions: mediaToCaptionsText(media),
        rejectedReactions: {positive: values.reactionsPositive, negative: values.reactionsNegative},
        publications: buildPublications(values, props),
        operations: valuesToPostingOperations(values),
        commentOperations: {
            view: values.hideComments ? "private" : "unset"
        }
    });
};

const valuesToPostingOperations = (values: PostingComposeValues) => ({
    view: values.viewPrincipal,
    viewComments: values.viewCommentsPrincipal,
    viewSharings: values.sharingsVisible ? "public" : "private",
    viewTotalSharings: values.sharingsVisible || values.totalSharingsVisible ? "public" : "private",
    addComment: values.addCommentPrincipal,
    trustComment: values.trustCommentPrincipal,
    viewReactions: values.reactionsEnabled ? (values.reactionsVisible ? "public" : "private") : "none",
    viewNegativeReactions: values.reactionsEnabled && values.reactionsNegativeEnabled
        ? (values.reactionsVisible ? "public" : "private")
        : "none",
    viewReactionTotals: values.reactionsEnabled
        ? (values.reactionsVisible || values.reactionTotalsVisible ? "public" : "private")
        : "none",
    viewNegativeReactionTotals: values.reactionsEnabled && values.reactionsNegativeEnabled
        ? (values.reactionsVisible || values.reactionTotalsVisible ? "public" : "private")
        : "none",
    viewReactionRatios: values.reactionsEnabled ? "public" : "none",
    viewNegativeReactionRatios: values.reactionsEnabled && values.reactionsNegativeEnabled
        ? "public"
        : "none",
    addReaction: values.reactionsEnabled ? "signed" : "none",
    addNegativeReaction: values.reactionsEnabled && values.reactionsNegativeEnabled ? "signed" : "none"
});

function isPostingContentEmpty(
    subject: string | null | undefined,
    text: string | Scripture | null | undefined,
    media: (MediaWithCaption | null)[] | MediaToAttach[] | null | undefined
): boolean {
    const subjectEmpty = !subject || subject.trim() === "";
    const textEmpty = typeof text === "string" ? isHtmlEmpty(text) : isScriptureEmpty(text);
    const mediaEmpty = media == null || media.length === 0;
    return subjectEmpty && textEmpty && mediaEmpty;
}

export const areValuesEmpty = (values: PostingComposeValues, features: PostingFeatures | null): boolean =>
    isPostingContentEmpty(features?.subjectPresent ? values.subject : null, values.body.value, values.body.media);

export const areImagesUploaded = (values: PostingComposeValues): boolean =>
    values.body.media == null || values.body.media.every(media => media != null);

function isPostingTextEmpty(postingText: PostingText): boolean {
    const {subject, text} = postingText.bodySrc != null ? JSON.parse(postingText.bodySrc) : {subject: null, text: null};
    return isPostingContentEmpty(subject, text, postingText.media);
}

export function isPostingTextChanged(postingText: PostingText, posting: PostingInfo | null) {
    if (posting == null) {
        return !isPostingTextEmpty(postingText);
    }
    if (postingText.bodySrc == null || posting.bodySrc == null) {
        return (postingText.bodySrc == null) !== (posting.bodySrc == null);
    }
    const {subject, text, linkPreviews} = JSON.parse(postingText.bodySrc);
    const {subject: prevSubject, text: prevText, linkPreviews: prevLinkPreviews} = posting.bodySrc;
    if (subject !== prevSubject || text !== prevText || !deepEqual(linkPreviews ?? [], prevLinkPreviews ?? [])) {
        return true;
    }
    const media = postingText.media != null
        ? postingText.media.map(ma => [
            ma.localMediaId ?? ma.remoteMedia?.mediaId,
            ma.localMediaId != null ? null : ma.remoteMedia?.title ?? null
        ])
        : [];
    const prevMedia = posting.media != null
        ? posting.media.map(ma => [
            ma.media?.id ?? ma.remoteMedia?.id,
            ma.media?.title ?? ma.remoteMedia?.title ?? null
        ])
        : [];
    if (!deepEqual(media, prevMedia)) {
        return true;
    }
    const prevOperations = {
        view: posting.operations?.view ?? "public",
        viewComments: posting.operations?.viewComments ?? "public",
        viewSharings: posting.operations?.viewSharings ?? "public",
        viewTotalSharings: posting.operations?.viewTotalSharings ?? "public",
        addComment: posting.operations?.addComment ?? "signed",
        trustComment: posting.operations?.trustComment ?? "signed",
        viewReactions: posting.operations?.viewReactions ?? "public",
        viewNegativeReactions: posting.operations?.viewNegativeReactions ?? "public",
        viewReactionTotals: posting.operations?.viewReactionTotals ?? "public",
        viewNegativeReactionTotals: posting.operations?.viewNegativeReactionTotals ?? "public",
        viewReactionRatios: posting.operations?.viewReactionRatios ?? "public",
        viewNegativeReactionRatios: posting.operations?.viewNegativeReactionRatios ?? "public",
        addReaction: posting.operations?.addReaction ?? "signed",
        addNegativeReaction: posting.operations?.addNegativeReaction ?? "signed"
    }
    return !deepEqual(postingText.operations, prevOperations);
}

export const postingComposeLogic = {

    // Note that this == undefined, when called from Formik
    mapPropsToValues(props: PostingComposeProps): PostingComposeValues {
        const avatar = props.draft != null
            ? props.draft.ownerAvatar ?? null
            : props.posting != null ? props.posting.ownerAvatar ?? null : props.avatarDefault;
        const fullName = props.draft != null
            ? props.draft.ownerFullName ?? null
            : props.posting != null ? props.posting.ownerFullName ?? null : props.fullNameDefault;
        const entry = props.draft ?? props.posting;
        const subject = (entry != null ? entry.bodySrc?.subject : props.sharedSubject) ?? "";
        let media = props.draft != null && props.homeOwnerName != null
            ? draftAttachmentsToMedia(
                props.draft.media,
                props.posting?.media,
                props.draft?.mediaCaptions ?? null,
                props.nodeName,
                props.homeOwnerName
            )
            : attachmentsToMedia(props.posting?.media);
        const bodyFormat = entry != null ? entry.bodySrcFormat ?? "markdown" : props.sourceFormatDefault;
        const text = entry != null ? entry.bodySrc?.text ?? "" : getSharedText(props, bodyFormat);
        const body = bodyFormat === "html/visual" ? normalizeDocument(htmlToScripture(text, false, media)) : text;
        // An empty list marks links already in the body as dismissed.
        const linkPreviewsInfo = entry != null || props.sharedTextNoLinkPreviews
            ? entry?.bodySrc?.linkPreviews ?? []
            : null;
        let linkPreviews, bodyUrls;
        [linkPreviews, bodyUrls, media] = bodyToLinkPreviews(body, linkPreviewsInfo, media);

        const viewPrincipal = props.draft != null
            ? props.draft.operations?.view ?? "public"
            : props.posting != null
                ? props.posting.operations?.view ?? "public"
                : props.visibilityDefault;
        const publishAtDefault = new Date();
        const publishAt = props.draft != null
            ? (props.draft.publishAt != null ? fromUnixTime(props.draft.publishAt) : publishAtDefault)
            : props.posting != null
                ? getPublishAt(props.posting.feedReferences) ?? publishAtDefault
                : publishAtDefault;
        const viewCommentsPrincipal = props.draft != null
            ? props.draft.operations?.viewComments ?? "public"
            : props.posting != null
                ? props.posting.operations?.viewComments ?? "public"
                : props.commentsVisibilityDefault;
        const addCommentPrincipal = props.draft != null
            ? props.draft.operations?.addComment ?? "signed"
            : props.posting != null
                ? props.posting.operations?.addComment ?? "signed"
                : props.commentAdditionDefault;
        const trustCommentPrincipal = props.draft != null
            ? props.draft.operations?.trustComment ?? "signed"
            : props.posting != null
                ? props.posting.operations?.trustComment ?? "signed"
                : props.commentTrustDefault;
        const hideComments = props.draft != null
            ? (props.draft.commentOperations?.view ?? "public") === "private"
            : props.posting != null
                ? (props.posting.commentOperations?.view ?? "public") === "private"
                : props.commentsHideDefault;
        const reactionsEnabled = props.draft != null
            ? (props.draft.operations?.addReaction ?? "signed") !== "none"
            : props.posting != null
                ? (props.posting.operations?.addReaction ?? "signed") !== "none"
                : props.reactionsEnabledDefault;
        const reactionsNegativeEnabled = props.draft != null
            ? (props.draft.operations?.addNegativeReaction ?? "signed") !== "none"
            : props.posting != null
                ? (props.posting.operations?.addNegativeReaction ?? "signed") !== "none"
                : props.reactionsNegativeEnabledDefault;
        const reactionsPositive =
            (props.draft != null ? props.draft.rejectedReactions?.positive : props.posting?.rejectedReactions?.positive)
            ?? props.reactionsPositiveDefault;
        const reactionsNegative =
            (props.draft != null ? props.draft.rejectedReactions?.negative : props.posting?.rejectedReactions?.negative)
            ?? props.reactionsNegativeDefault;
        const reactionsVisible = props.draft != null
            ? (props.draft.operations?.viewReactions ?? "public") === "public"
            : props.posting != null
                ? (props.posting.operations?.viewReactions ?? "public") === "public"
                : props.reactionsVisibleDefault;
        const reactionTotalsVisible = props.draft != null
            ? (props.draft.operations?.viewReactionTotals ?? "public") === "public"
            : props.posting != null
                ? (props.posting.operations?.viewReactionTotals ?? "public") === "public"
                : props.reactionTotalsVisibleDefault;
        const sharingsVisible = props.draft != null
            ? (props.draft.operations?.viewSharings ?? "public") === "public"
            : props.posting != null
                ? (props.posting.operations?.viewSharings ?? "public") === "public"
                : props.sharingsVisibleDefault;
        const totalSharingsVisible = props.draft != null
            ? (props.draft.operations?.viewTotalSharings ?? "public") === "public"
            : props.posting != null
                ? (props.posting.operations?.viewTotalSharings ?? "public") === "public"
                : props.totalSharingsVisibleDefault;
        const updateImportant = props.draft != null ? props.draft.updateInfo?.important ?? false : false;
        const updateDescription = props.draft != null ? props.draft.updateInfo?.description ?? "" : "";

        return {
            idempotencyKey: newIdempotencyKey(),
            avatar,
            fullName,
            subject,
            body: new RichTextValue(body, bodyFormat, media),
            bodyUrls,
            linkPreviews,
            bodyFormat,
            viewPrincipal,
            publishAtDefault,
            publishAt,
            viewCommentsPrincipal,
            viewCommentsPrincipalDefault: viewCommentsPrincipal,
            addCommentPrincipal,
            addCommentPrincipalDefault: addCommentPrincipal,
            trustCommentPrincipal,
            trustCommentPrincipalDefault: trustCommentPrincipal,
            hideComments,
            hideCommentsDefault: hideComments,
            reactionsEnabled,
            reactionsEnabledDefault: reactionsEnabled,
            reactionsNegativeEnabled,
            reactionsNegativeEnabledDefault: reactionsNegativeEnabled,
            reactionsPositiveDefault: reactionsPositive,
            reactionsPositive,
            reactionsNegativeDefault: reactionsNegative,
            reactionsNegative,
            reactionsVisibleDefault: reactionsVisible,
            reactionsVisible,
            reactionTotalsVisibleDefault: reactionTotalsVisible,
            reactionTotalsVisible,
            sharingsVisibleDefault: sharingsVisible,
            sharingsVisible,
            totalSharingsVisibleDefault: totalSharingsVisible,
            totalSharingsVisible,
            updateImportant,
            updateDescription
        };
    },

    handleSubmit(values: PostingComposeValues, formik: FormikBag<PostingComposeProps, PostingComposeValues>): void {
        formik.setStatus("submitted");
        dispatch(composePost(
            formik.props.postingId,
            valuesToPostingText(values, formik.props),
            valuesToPostingSourceText(values, formik.props),
            mediaToCaptions(values.body.media),
            mediaIsCompressionPending(values.body.media, formik.props.posting?.media),
            {hideComments: values.hideCommentsDefault},
            values.idempotencyKey
        ));
        let settings = [];
        if (values.bodyFormat.trim() !== formik.props.sourceFormatDefault) {
            settings.push({
                name: CLIENT_SETTINGS_PREFIX + "posting.body-src-format.default",
                value: values.bodyFormat.trim()
            });
        }
        if (settings.length > 0) {
            dispatch(settingsUpdate(settings));
        }

        formik.setSubmitting(false);
    }

};
