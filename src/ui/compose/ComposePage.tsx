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
import { composeConflictClose } from "state/compose/actions";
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
    composePageLogic,
    ComposePageProps,
    ComposePageValues
} from "ui/compose/posting-compose";
import NodeName from "ui/nodename/NodeName";
import { ConflictWarning, Loading, OnlyDesktop, OnlyMobile } from "ui/control";
import { AvatarField, InputField } from "ui/control/field";
import { RichTextField } from "ui/control/richtexteditor";
import { Page } from "ui/page/Page";
import MobileBack from "ui/page/MobileBack";
import DesktopBack from "ui/page/DesktopBack";
import { useHomeNews } from "ui/feed/feeds";
import MainMenuSidebar from "ui/mainmenu/MainMenuSidebar";
import ComposeViewPrincipal from "ui/compose/ComposeViewPrincipal";
import ComposeDrafts from "ui/compose/drafts/ComposeDrafts";
import ComposeFeatures from "ui/compose/features/ComposeFeatures";
import ComposeSubmitButton from "ui/compose/ComposeSubmitButton";
import ComposePreviewDialog from "ui/compose/ComposePreviewDialog";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";
import { ut } from "util/url";
import "./ComposePage.css";

type Props = ComposePageProps & FormikProps<ComposePageValues>;

function ComposePageInner(props: Props) {
    const {
        postingId, features, avatarDefault, ownerSourceUri, posting, sharedSubject, sharedText, smileysEnabled, values,
        resetForm
    } = props;

    const ready = useSelector(isComposeReady);
    const draftId = useSelector(getComposeDraftId);
    const draft = useSelector((state: ClientState) => state.compose.draft);
    const formId = useSelector(getComposeFormId);
    const loadingContent = useSelector((state: ClientState) =>
        state.compose.loadingPosting || state.compose.loadingDraft
    );
    const ownerName = useSelector(getHomeOwnerName);
    const atHomeNode = useSelector(isAtHomeNode);
    const postAllowed = features?.post ?? atHomeNode;
    const conflict = useSelector((state: ClientState) => state.compose.conflict);
    const beingPosted = useSelector((state: ClientState) => state.compose.beingPosted);
    const showPreview = useSelector((state: ClientState) => state.compose.showPreview);
    const newsHref = useHomeNews();
    const dispatch = useDispatcher();
    const {t} = useTranslation();

    const [postWarningClosed, setPostWarningClosed] = useState<boolean>(false);

    const postWarningClose = () => setPostWarningClosed(true);

    useEffect(() => {
        const values = composePageLogic.mapPropsToValues(props);
        resetForm({values});
        setPostWarningClosed(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [posting, avatarDefault, formId, sharedSubject, sharedText, setPostWarningClosed]); // 'props' are missing on purpose

    let backNodeName = REL_HOME;
    let backHref = newsHref;
    let backTitle = t("back-news");
    if (postingId != null) {
        backNodeName = REL_CURRENT;
        backHref = ut`/post/${postingId}`;
        backTitle = t("back-post")
    }

    const title = postingId == null ? t("new-post-title") : t("edit-post-title");
    const sourceFormats = features?.sourceFormats ?? [];
    const submitDisabled = !ready || areValuesEmpty(values, features) || !areImagesUploaded(values);
    return (
        <Page className="compose-page">
            <div className="page-left-pane">
                <MainMenuSidebar/>
            </div>
            <div className="page-central-pane">
                <MobileBack nodeName={backNodeName} href={backHref} sticky>
                    {title}
                    {loadingContent && <Loading/>}
                </MobileBack>
                <DesktopBack nodeName={backNodeName} href={backHref}>
                    {backTitle}
                    {loadingContent && <Loading/>}
                </DesktopBack>
                <main className="composer">
                    <Form>
                        {(!postAllowed && !postWarningClosed) &&
                            <ConflictWarning text={t("post-not-allowed")} onClose={postWarningClose}/>
                        }
                        {conflict &&
                            <ConflictWarning text={t("post-edited-conflict")}
                                             onClose={() => dispatch(composeConflictClose())}/>
                        }
                        <div className="info-line">
                            <div className="info">
                                <AvatarField name="avatar" size={56} disabled={!ready}/>
                                <div className="body">
                                    <NodeName name={ownerName} fullName={values.fullName} sourceUri={ownerSourceUri}
                                              linked={false} popup={false} className="ms-2"/>
                                    <ComposeViewPrincipal/>
                                </div>
                            </div>
                            <OnlyDesktop><ComposeDrafts ready={ready}/></OnlyDesktop>
                        </div>
                        {features?.subjectPresent &&
                            <InputField name="subject" title="Title" disabled={!ready}/>
                        }
                        <RichTextField
                            key={ready ? formId : "loading"}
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
                            autoFocus
                            maxHeight="max(100vh - 26rem, 10.8em)"
                        >
                            <OnlyMobile><ComposeDrafts ready={ready}/></OnlyMobile>
                        </RichTextField>

                        <ComposeFeatures sourceFormats={sourceFormats} updateInfo={postingId != null}/>
                        <ComposeSubmitButton loading={beingPosted} update={postingId != null}
                                             disabled={submitDisabled}/>
                    </Form>
                </main>
            </div>
            {showPreview && <ComposePreviewDialog/>}
        </Page>
    );
}

const ComposePageOuter = withFormik(composePageLogic)(ComposePageInner);

export default function ComposePage() {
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
    const newsFeedEnabled = useSelector((state: ClientState) =>
        getSetting(state, "posting.feed.news.enabled") as boolean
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

    return (
        <ComposePageOuter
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
            newsFeedEnabled={newsFeedEnabled}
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
