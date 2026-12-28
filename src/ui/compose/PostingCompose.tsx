import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Form, FormikProps, withFormik } from 'formik';
import { useTranslation } from 'react-i18next';

import { PrincipalValue, SourceFormat } from "api";
import { ClientState } from "state/state";
import {
    getHomeOwnerAvatar,
    getHomeOwnerFullName,
    getHomeOwnerGender,
    getHomeOwnerName,
    getHomeOwnerSourceUri
} from "state/home/selectors";
import { getSetting } from "state/settings/selectors";
import { getOwnerName, isAtHomeNode } from "state/node/selectors";
import { composeClose, composeConflictClose, composeOpen } from "state/compose/actions";
import {
    getComposeDraftId,
    getComposeFormId,
    getComposePostingId,
    getPostingFeatures,
    isComposeReady
} from "state/compose/selectors";
import { useDispatcher } from "ui/hook";
import {
    areImagesUploaded,
    areValuesEmpty,
    postingComposeLogic,
    PostingComposeProps,
    PostingComposeValues
} from "ui/compose/posting-compose";
import NodeName from "ui/nodename/NodeName";
import { ConflictWarning, OnlyDesktop, OnlyMobile } from "ui/control";
import { AvatarField, InputField } from "ui/control/field";
import { RichTextField } from "ui/control/richtexteditor";
import ComposeViewPrincipal from "ui/compose/ComposeViewPrincipal";
import ComposeDrafts from "ui/compose/drafts/ComposeDrafts";
import ComposeFeatures from "ui/compose/features/ComposeFeatures";
import ComposeSubmitButton from "ui/compose/ComposeSubmitButton";
import ComposePreviewDialog from "ui/compose/ComposePreviewDialog";
import { REL_CURRENT } from "util/rel-node-name";
import "./PostingCompose.css";

type OuterProps = PostingComposeProps & FormikProps<PostingComposeValues>;

function PostingComposeInner(props: OuterProps) {
    const {
        autoFocus, maxHeight, hideInfo, hideAdvancedOptions, feedNames, viewPrincipal, postingId, features, draft,
        avatarDefault, homeOwnerName, ownerSourceUri, sharedSubject, sharedText, smileysEnabled, values, resetForm
    } = props;

    const ready = useSelector(isComposeReady);
    const draftId = useSelector(getComposeDraftId);
    const atHomeNode = useSelector(isAtHomeNode);
    const postAllowed = features?.post ?? atHomeNode;
    const conflict = useSelector((state: ClientState) => state.compose.conflict);
    const beingPosted = useSelector((state: ClientState) => state.compose.beingPosted);
    const showPreview = useSelector((state: ClientState) => state.compose.showPreview);
    const dispatch = useDispatcher();
    const {t} = useTranslation();

    const [postWarningClosed, setPostWarningClosed] = useState<boolean>(false);

    const postWarningClose = () => setPostWarningClosed(true);

    useEffect(() => {
        const values = postingComposeLogic.mapPropsToValues(props);
        resetForm({values});
        setPostWarningClosed(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [avatarDefault, sharedSubject, sharedText]); // 'props' are missing on purpose

    const sourceFormats = features?.sourceFormats ?? [];
    const submitDisabled = !ready || areValuesEmpty(values, features) || !areImagesUploaded(values);
    const drafts = <ComposeDrafts ready={ready} feedNames={feedNames} viewPrincipal={viewPrincipal}/>;
    return (
        <>
            <Form className="composer">
                {(!postAllowed && !postWarningClosed) &&
                    <ConflictWarning text={t("post-not-allowed")} onClose={postWarningClose}/>
                }
                {conflict &&
                    <ConflictWarning text={t("post-edited-conflict")}
                                     onClose={() => dispatch(composeConflictClose())}/>
                }
                <div className="info-line">
                    {!hideInfo &&
                        <div className="info">
                            <AvatarField name="avatar" size={56} disabled={!ready}/>
                            <div className="body">
                                <NodeName name={homeOwnerName} fullName={values.fullName} sourceUri={ownerSourceUri}
                                          linked={false} popup={false} className="ms-2"/>
                                <ComposeViewPrincipal viewPrincipal={viewPrincipal}/>
                            </div>
                        </div>
                    }
                    <OnlyDesktop>{drafts}</OnlyDesktop>
                </div>
                {features?.subjectPresent &&
                    <InputField name="subject" title="Title" disabled={!ready}/>
                }
                <RichTextField
                    key={ready ? "ready" : "loading"}
                    name="body"
                    placeholder={t("whats-new")}
                    disabled={!ready || beingPosted}
                    format={values.bodyFormat}
                    smileysEnabled={smileysEnabled}
                    features={features}
                    nodeName={REL_CURRENT}
                    draftId={draftId}
                    draftReady={ready}
                    draftMedia={draft?.media}
                    urlsField="bodyUrls"
                    linkPreviewsField="linkPreviews"
                    autoFocus={autoFocus}
                    maxHeight={maxHeight}
                >
                    <OnlyMobile>{drafts}</OnlyMobile>
                </RichTextField>

                {!hideAdvancedOptions &&
                    <ComposeFeatures sourceFormats={sourceFormats} updateInfo={postingId != null}/>
                }
                <ComposeSubmitButton loading={beingPosted} update={postingId != null}
                                     disabled={submitDisabled}/>
            </Form>
            {showPreview && <ComposePreviewDialog/>}
        </>
    );
}

const PostingComposeOuter = withFormik(postingComposeLogic)(PostingComposeInner);

interface Props extends Pick<
    PostingComposeProps, "autoFocus" | "maxHeight" | "hideInfo" | "hideAdvancedOptions" | "feedNames" | "viewPrincipal"
> {
    standalone?: boolean;
    initialPostingId?: string | null;
    initialDraftId?: string | null;
}

export default function PostingCompose({standalone, initialPostingId, initialDraftId, ...props}: Props) {
    const dispatch = useDispatcher();
    const mode = useSelector((state: ClientState) => state.compose.mode);
    const formId = useSelector(getComposeFormId);
    const nodeName = useSelector(getOwnerName);
    const homeOwnerName = useSelector(getHomeOwnerName);
    const gender = useSelector(getHomeOwnerGender);
    const fullNameDefault = useSelector(getHomeOwnerFullName);
    const ownerSourceUriDefault = useSelector(getHomeOwnerSourceUri);
    const avatarDefault = useSelector(getHomeOwnerAvatar);
    const postingId = useSelector(getComposePostingId);
    const features = useSelector(getPostingFeatures);
    const posting = useSelector((state: ClientState) => state.compose.posting);
    const draft = useSelector((state: ClientState) => state.compose.draft);
    const sharedSubject = useSelector((state: ClientState) => state.compose.sharedSubject);
    const sharedText = useSelector((state: ClientState) => state.compose.sharedText);
    const sharedTextType = useSelector((state: ClientState) => state.compose.sharedTextType);
    const sharedTextNoLinkPreviews = useSelector((state: ClientState) => state.compose.sharedTextNoLinkPreviews);
    const smileysEnabled = useSelector((state: ClientState) =>
        getSetting(state, "posting.smileys.enabled") as boolean
    );
    const avatarShapeDefault = useSelector((state: ClientState) =>
        getSetting(state, "avatar.shape.default") as string
    );
    const visibilityDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.visibility.default") as PrincipalValue
    );
    const commentsVisibilityDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.comments.visibility.default") as PrincipalValue
    );
    const commentAdditionDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.comments.addition.default") as PrincipalValue
    );
    const commentTrustDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.comments.trust.default") as PrincipalValue
    );
    const commentsHideDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.comments.hide.default") as boolean
    );
    const reactionsEnabledDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.reactions.enabled.default") as boolean
    );
    const reactionsNegativeEnabledDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.reactions.negative.enabled.default") as boolean
    );
    const reactionsPositiveDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.reactions-disabled.positive.default") as string
    );
    const reactionsNegativeDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.reactions-disabled.negative.default") as string
    );
    const reactionsVisibleDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.reactions.visible.default") as boolean
    );
    const reactionTotalsVisibleDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.reactions.totals-visible.default") as boolean
    );
    const sharingsVisibleDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.sharings.visible.default") as boolean
    );
    const totalSharingsVisibleDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.sharings.totals-visible.default") as boolean
    );
    const sourceFormatDefault = useSelector((state: ClientState) =>
        getSetting(state, "posting.body-src-format.default") as SourceFormat
    );

    useEffect(() => {
        if (!standalone) {
            dispatch(composeOpen(initialPostingId, initialDraftId));
            return () => {
                dispatch(composeClose());
            };
        }
    }, [dispatch, standalone, initialPostingId, initialDraftId]);

    if (mode !== (standalone ? "page" : "embedded")) {
        return null;
    }

    return (
        <PostingComposeOuter
            key={formId}
            {...props}
            nodeName={nodeName}
            homeOwnerName={homeOwnerName}
            gender={gender}
            ownerSourceUri={ownerSourceUriDefault}
            fullNameDefault={fullNameDefault}
            avatarDefault={avatarDefault}
            postingId={postingId}
            features={features}
            posting={posting}
            draft={draft}
            sharedSubject={sharedSubject}
            sharedText={sharedText}
            sharedTextType={sharedTextType}
            sharedTextNoLinkPreviews={sharedTextNoLinkPreviews}
            smileysEnabled={smileysEnabled}
            avatarShapeDefault={avatarShapeDefault}
            visibilityDefault={visibilityDefault}
            commentsVisibilityDefault={commentsVisibilityDefault}
            commentAdditionDefault={commentAdditionDefault}
            commentTrustDefault={commentTrustDefault}
            commentsHideDefault={commentsHideDefault}
            reactionsEnabledDefault={reactionsEnabledDefault}
            reactionsNegativeEnabledDefault={reactionsNegativeEnabledDefault}
            reactionsPositiveDefault={reactionsPositiveDefault}
            reactionsNegativeDefault={reactionsNegativeDefault}
            reactionsVisibleDefault={reactionsVisibleDefault}
            reactionTotalsVisibleDefault={reactionTotalsVisibleDefault}
            sharingsVisibleDefault={sharingsVisibleDefault}
            totalSharingsVisibleDefault={totalSharingsVisibleDefault}
            sourceFormatDefault={sourceFormatDefault}
        />
    );
}
