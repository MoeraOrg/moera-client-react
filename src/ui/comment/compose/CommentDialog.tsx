import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Form, FormikProps, withFormik } from 'formik';
import { useTranslation } from 'react-i18next';

import { SourceFormat } from "api";
import { ClientState } from "state/state";
import { getOwnerName } from "state/node/selectors";
import {
    getHomeOwnerAvatar,
    getHomeOwnerFullName,
    getHomeOwnerGender,
    getHomeOwnerName,
    getHomeOwnerSourceUri,
    isConnectedToHome
} from "state/home/selectors";
import { getSetting } from "state/settings/selectors";
import {
    closeCommentDialog,
    commentDialogCommentReset,
    commentDialogConflictClose
} from "state/detailedposting/actions";
import {
    getCommentDialogComment,
    getCommentsReceiverName,
    getCommentsReceiverPostingId,
    isCommentDialogConflict,
    isCommentDialogReady
} from "state/detailedposting/selectors";
import { confirmBox } from "state/confirmbox/actions";
import { getPostingFeatures } from "state/compose/selectors";
import { useDispatcher } from "ui/hook";
import { Icon, msCloudDone, msCloudUpload } from "ui/material-symbols";
import NodeName from "ui/nodename/NodeName";
import { Button, ConflictWarning, ModalDialog } from "ui/control";
import { AvatarField } from "ui/control/field";
import { RichTextField } from "ui/control/richtexteditor";
import { commentComposeLogic, CommentComposeProps, CommentComposeValues } from "ui/comment/compose/comment-compose";
import { useCommentDraftSaver } from "ui/comment/compose/comment-draft-saver";
import { REL_CURRENT } from "util/rel-node-name";
import "./CommentDialog.css";

type Props = CommentComposeProps & FormikProps<CommentComposeValues>;

function CommentDialogInner(props: Props) {
    const {
        ownerName, ownerFullName, ownerSourceUri, draft, comment, smileysEnabled, sourceFormatDefault, resetForm,
        submitForm
    } = props;

    const commentId = comment?.id ?? null;

    const ready = useSelector(isCommentDialogReady);
    const receiverName = useSelector(getCommentsReceiverName);
    const conflict = useSelector(isCommentDialogConflict);
    const loading = useSelector((state: ClientState) =>
        state.detailedPosting.commentDialog.loading || state.detailedPosting.commentDialog.loadingDraft);
    const beingPosted = useSelector((state: ClientState) => state.detailedPosting.commentDialog.beingPosted);
    const submitKey = useSelector((state: ClientState) => getSetting(state, "comment.submit-key") as string);
    const features = useSelector(getPostingFeatures);
    const dispatch = useDispatcher();
    const {t} = useTranslation();

    useEffect(() => {
        const values = commentComposeLogic.mapPropsToValues(props);
        resetForm({values});
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [commentId, ready]); // 'props' are missing on purpose

    const onCancel = (event: React.MouseEvent) => {
        if (draft == null) {
            dispatch(closeCommentDialog());
        } else {
            dispatch(confirmBox({
                message: t("forget-changes"),
                yes: t("forget"),
                no: t("cancel"),
                onYes: commentDialogCommentReset(draft.id, true),
                variant: "danger"
            }));
        }
        event.preventDefault();
    };

    const {unsaved, saving, saved} = useCommentDraftSaver(commentId);

    return (
        <ModalDialog title={t("edit-comment")} className="comment-dialog" size="feed" loading={loading} expand
                     onClose={() => dispatch(closeCommentDialog())}>
            {conflict &&
                <ConflictWarning text={t("comment-edited-conflict")}
                                 onClose={() => dispatch(commentDialogConflictClose())}/>
            }
            <Form>
                <div className="modal-body">
                    <div className="owner-line">
                        <AvatarField name="avatar" size={36} disabled={!ready || beingPosted}/>
                        <NodeName name={ownerName} fullName={ownerFullName} sourceUri={ownerSourceUri}
                                  linked={false} popup={false}/>
                    </div>
                    <RichTextField
                        key={commentId}
                        name="body"
                        rows={5}
                        maxHeight="max(100vh - 45rem)"
                        features={features}
                        nodeName={receiverName ?? REL_CURRENT}
                        noEmbeddedMedia
                        draftId={draft?.id ?? null}
                        draftReady={ready}
                        draftMedia={draft?.media}
                        autoFocus
                        disabled={!ready || beingPosted}
                        smileysEnabled={smileysEnabled}
                        format={sourceFormatDefault}
                        submitKey={submitKey}
                        onSubmit={() => submitForm()}
                        urlsField="bodyUrls"
                        linkPreviewsField="linkPreviews"
                        linkPreviewsSmall
                    />
                </div>
                <div className="modal-footer">
                    {ready &&
                        <span className="draft-status">
                            {!unsaved && saving && <Icon icon={msCloudUpload} size={20}/>}
                            {!unsaved && saved && <Icon icon={msCloudDone} size={20}/>}
                        </span>
                    }
                    <Button variant="secondary" disabled={!ready || beingPosted} onClick={onCancel}>
                        {t("cancel")}
                    </Button>
                    <Button variant="primary" type="submit" loading={beingPosted} disabled={!ready || beingPosted}>
                        {t("update")}
                    </Button>
                </div>
            </Form>
        </ModalDialog>
    );
}

const CommentDialogOuter = withFormik(commentComposeLogic)(CommentDialogInner);

export default function CommentDialog() {
    const connectedToHome = useSelector(isConnectedToHome);
    const nodeName = useSelector(getOwnerName);
    const ownerName = useSelector(getHomeOwnerName);
    const ownerFullName = useSelector(getHomeOwnerFullName);
    const ownerSourceUri = useSelector(getHomeOwnerSourceUri);
    const ownerGender = useSelector(getHomeOwnerGender);
    const avatarDefault = useSelector(getHomeOwnerAvatar);
    const receiverPostingId = useSelector(getCommentsReceiverPostingId);
    const comment = useSelector(getCommentDialogComment);
    const draft = useSelector((state: ClientState) => state.detailedPosting.commentDialog.draft);
    const reactionsPositiveDefault = useSelector((state: ClientState) =>
        getSetting(state, "comment.reactions-disabled.positive.default") as string);
    const reactionsNegativeDefault = useSelector((state: ClientState) =>
        getSetting(state, "comment.reactions-disabled.negative.default") as string);
    const sourceFormatDefault = useSelector((state: ClientState) =>
        getSetting(state, "comment.body-src-format.default") as SourceFormat);
    const smileysEnabled = useSelector((state: ClientState) => getSetting(state, "comment.smileys.enabled") as boolean);

    return (
        <CommentDialogOuter
            nodeName={nodeName}
            homeOwnerName={ownerName}
            avatarDefault={avatarDefault}
            receiverPostingId={receiverPostingId}
            comment={comment}
            draft={draft}
            formId={null}
            connectedToHome={connectedToHome}
            ownerName={ownerName}
            ownerFullName={ownerFullName}
            ownerSourceUri={ownerSourceUri}
            ownerFullNameDefault={null}
            ownerGender={ownerGender}
            smileysEnabled={smileysEnabled}
            sourceFormatDefault={sourceFormatDefault}
            reactionsPositiveDefault={reactionsPositiveDefault}
            reactionsNegativeDefault={reactionsNegativeDefault}
            repliedToId={comment?.repliedTo?.id ?? null}
        />
    );
}
