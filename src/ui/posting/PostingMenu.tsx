import React, { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { SHERIFF_GOOGLE_PLAY_TIMELINE } from "sheriffs";
import { PostingInfo } from "api";
import { ClientState } from "state/state";
import { confirmBox } from "state/confirmbox/actions";
import {
    postingCommentAddedBlock,
    postingCommentAddedUnblock,
    postingCommentsSubscribe,
    postingCommentsUnsubscribe,
    postingCopyLink,
    postingDelete,
    postingPickedLoad,
    postingSave
} from "state/postings/actions";
import { storyDelete, storyPinningUpdate, storyRemindersUpdate } from "state/stories/actions";
import { openChangeDateDialog } from "state/changedatedialog/actions";
import { openSourceDialog } from "state/sourcedialog/actions";
import { entryCopyText } from "state/entrycopytextdialog/actions";
import { getHomeOwnerName, isConnectedToHome, isGooglePlaySheriff, isHomeNode } from "state/home/selectors";
import { getOwnerName, isAtHomeNode, isPermitted } from "state/node/selectors";
import { getSetting } from "state/settings/selectors";
import {
    getHomePostingByRemote,
    getMinimalPostingStory,
    getPostingCommentAddedInstantBlockId,
    getPostingCommentsSubscriptionId,
    isPostingSheriff,
    isPostingSheriffProhibited
} from "state/postings/selectors";
import { commentsShowInvisibleSet } from "state/detailedposting/actions";
import { hasInvisibleComments, isCommentsShowInvisible } from "state/detailedposting/selectors";
import { openSheriffOrderDialog, sheriffOrderDelete } from "state/sherifforderdialog/actions";
import { recommendationAllow, recommendationDont } from "state/feeds/actions";
import { isSavedFeed, SavedFeedName } from "state/feeds/saved-feeds";
import { nodeCardPrepare } from "state/nodecards/actions";
import { getNodeCard } from "state/nodecards/selectors";
import { useDispatcher } from "ui/hook";
import { MinimalStoryInfo } from "ui/types";
import { DropdownMenu, DropdownMenuItems } from "ui/control";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";
import { formatFullName } from "util/names";
import { ut } from "util/url";
import "ui/entry/EntryMenu.css";

interface Props {
    posting: PostingInfo;
    feedName: string | null;
    story: MinimalStoryInfo | null;
    detailed?: boolean;
}

function PostingMenuItems({posting, feedName, story, detailed}: Props) {
    const atHome = useSelector(isAtHomeNode);
    const connectedToHome = useSelector(isConnectedToHome);
    const homeOwnerName = useSelector(getHomeOwnerName);
    const nodeOwnerName = useSelector(getOwnerName);
    const commentsSubscriptionId = useSelector((state: ClientState) =>
        getPostingCommentsSubscriptionId(state, posting.id, REL_CURRENT)
    );
    const commentAddedInstantBlockId = useSelector((state: ClientState) =>
        getPostingCommentAddedInstantBlockId(state, posting.id, REL_CURRENT)
    );
    const containsInvisibleComments = useSelector((state: ClientState) =>
        (detailed ?? false) && hasInvisibleComments(state)
    );
    const showInvisibleComments = useSelector((state: ClientState) =>
        (detailed ?? false) && isCommentsShowInvisible(state)
    );
    const postingEditable = useSelector((state: ClientState) => isPermitted("edit", posting, "owner", state));
    const postingDeletable = useSelector((state: ClientState) => isPermitted("delete", posting, "private", state));
    const confirmDelete = useSelector((state: ClientState) => getSetting(state, "posting.delete.confirm") as boolean);
    const storyEditable = useSelector((state: ClientState) =>
        story != null && isPermitted("edit", story, "admin", state)
    );
    const googlePlayGoverned = isPostingSheriff(posting, SHERIFF_GOOGLE_PLAY_TIMELINE);
    const googlePlaySheriff = useSelector(isGooglePlaySheriff);
    const googlePlayProhibited = isPostingSheriffProhibited(posting, SHERIFF_GOOGLE_PLAY_TIMELINE);
    const dispatch = useDispatcher();
    const {t} = useTranslation();

    const onCopyLink = () => dispatch(postingCopyLink(posting.id, REL_CURRENT));

    const onCopyText = () =>
        dispatch(entryCopyText(posting.body, "ask", posting.receiverName ?? REL_CURRENT, posting.media ?? null));

    const receiverName = posting.receiverName ?? nodeOwnerName;
    const ownerName = posting.receiverName ?? posting.ownerName;
    const fullName = (posting.receiverName != null ? posting.receiverFullName : posting.ownerFullName) ?? null;
    const gender = (posting.receiverName != null ? posting.receiverGender : posting.ownerGender) ?? null;
    const postingId = posting.receiverPostingId ?? posting.id;

    const card = useSelector((state: ClientState) => getNodeCard(state, ownerName));
    const subscribed = card?.subscription.subscription != null;
    const blocked = card?.blocking.blocked != null && card.blocking.blocked.length > 0;
    const notRecommended = card?.recommendations.excluded ?? false;

    const ownPosting = useSelector((state: ClientState) => isHomeNode(state, ownerName));
    const followingComments = ownPosting ? commentAddedInstantBlockId == null : commentsSubscriptionId != null;
    const originalDeleted = posting.receiverDeletedAt != null;

    const homePosting = useSelector((state: ClientState) =>
        atHome ? posting : (receiverName != null ? getHomePostingByRemote(state, receiverName, postingId) : null)
    );
    const homePostingRequestKey = useRef<string | null>(null);
    const postingSaveable = homeOwnerName != null && (homePosting != null || (receiverName != null && !originalDeleted));
    const favoritesStory = atHome && feedName === "favorites" && story != null
        ? story
        : getMinimalPostingStory(homePosting, "favorites");
    const readLaterStory = atHome && feedName === "read-later" && story != null
        ? story
        : getMinimalPostingStory(homePosting, "read-later");
    const remindersEnabled = readLaterStory?.enableReminders ?? true;

    useEffect(() => {
        if (homeOwnerName != null && ownerName != null && !ownPosting) {
            dispatch(nodeCardPrepare(ownerName));
        }
    }, [dispatch, homeOwnerName, ownPosting, ownerName]);

    useEffect(() => {
        if (!connectedToHome || homeOwnerName == null || receiverName == null || homePosting != null) {
            return;
        }
        const key = `${homeOwnerName}:${receiverName}:${postingId}`;
        if (homePostingRequestKey.current !== key) {
            homePostingRequestKey.current = key;
            dispatch(postingPickedLoad(postingId, receiverName));
        }
    }, [dispatch, connectedToHome, homeOwnerName, homePosting, receiverName, postingId]);

    const onFollowComments = () => {
        if (ownPosting) {
            dispatch(postingCommentAddedUnblock(posting.id, REL_CURRENT));
        } else {
            dispatch(postingCommentsSubscribe(posting.id, REL_CURRENT));
        }
    }

    const onUnfollowComments = () => {
        if (ownPosting) {
            dispatch(postingCommentAddedBlock(posting.id, REL_CURRENT));
        } else {
            dispatch(postingCommentsUnsubscribe(posting.id, REL_CURRENT));
        }
    }

    const onAddToFavorites = () => {
        if (homePosting != null) {
            dispatch(postingSave(homePosting.id, REL_HOME, "favorites"));
        } else if (receiverName != null) {
            dispatch(postingSave(postingId, receiverName, "favorites"));
        }
    };

    const onAddToReadLater = () => {
        if (homePosting != null) {
            dispatch(postingSave(homePosting.id, REL_HOME, "read-later"));
        } else if (receiverName != null) {
            dispatch(postingSave(postingId, receiverName, "read-later"));
        }
    };

    const onRemoveFromSaved = (savedFeed: SavedFeedName, savedStory: MinimalStoryInfo | null, messageKey: string) => {
        if (homePosting == null || savedStory == null) {
            return;
        }
        const remove = storyDelete(REL_HOME, savedStory, savedFeed, homePosting.id);
        const hasOtherStories = homePosting.feedReferences?.some(ref => ref.storyId !== savedStory.id);
        if (homePosting.receiverName == null && !hasOtherStories) {
            dispatch(confirmBox({
                message: t(messageKey),
                yes: t("delete"),
                no: t("cancel"),
                onYes: remove,
                variant: "danger"
            }));
        } else {
            dispatch(remove);
        }
    };

    const onRemoveFromFavorites = () =>
        onRemoveFromSaved("favorites", favoritesStory, "delete-post-from-favorites");

    const onRemoveFromReadLater = () =>
        onRemoveFromSaved("read-later", readLaterStory, "delete-post-from-read-later");

    const onToggleReminders = () => {
        if (readLaterStory != null && homePosting != null) {
            dispatch(storyRemindersUpdate(readLaterStory.id, homePosting.id, !remindersEnabled));
        }
    };

    const onDelete = () => {
        const repostsLeft = (posting.feedReferences?.filter(r => r.feedName === "timeline") ?? []).length - 1;

        const onDelete = (deleteAll: boolean) =>
            feedName == null || story == null || repostsLeft <= 0 || deleteAll
                ? postingDelete(posting.id, REL_CURRENT, feedName, story)
                : storyDelete(REL_CURRENT, story, feedName, posting.id);

        if (confirmDelete) {
            dispatch(confirmBox({
                message: feedName == null && repostsLeft > 0
                    ? t("delete-post-with-reposts", {heading: posting.heading, count: repostsLeft})
                    : t("delete-post", {heading: posting.heading}),
                yes: t("delete"),
                no: t("cancel"),
                dontShowAgain: feedName != null && repostsLeft > 0
                    ? t("delete-more-reposts", {count: repostsLeft})
                    : undefined,
                dontShowAgainBox: feedName != null && repostsLeft > 0,
                onYes: onDelete,
                variant: "danger"
            }));
        } else {
            dispatch(onDelete(repostsLeft <= 0));
        }
    };

    const onPin = () => story != null && dispatch(storyPinningUpdate(story.id, !story.pinned));

    const onChangeDate = () => story != null && dispatch(openChangeDateDialog(story.id, story.publishedAt));

    const onDontRecommend = () => {
        dispatch(confirmBox({
            message: t("dont-recommend-user", {name: formatFullName(ownerName, fullName)}),
            yes: t("dont-recommend"),
            no: t("cancel"),
            onYes: deleteAll => ownerName ? recommendationDont(ownerName, deleteAll) : null,
            variant: "danger",
            dontShowAgain: t("delete-all-his-recommended", {gender: gender}),
            dontShowAgainBox: true
        }));
    }

    const onAllowRecommend = () => dispatch(recommendationAllow(ownerName));

    const onViewSource = () => {
        if (posting.receiverName == null) {
            dispatch(openSourceDialog(REL_CURRENT, posting.id));
        } else {
            if (posting.receiverPostingId != null) {
                dispatch(openSourceDialog(posting.receiverName, posting.receiverPostingId));
            }
        }
    };

    const onShowInvisibleComments = () => dispatch(commentsShowInvisibleSet(true));

    const onHideInvisibleComments = () => dispatch(commentsShowInvisibleSet(false));

    const onHideInGooglePlay = () =>
        dispatch(openSheriffOrderDialog({
            nodeName: ownerName,
            fullName,
            feedName: "timeline",
            postingOwnerName: ownerName,
            postingOwnerFullName: fullName,
            postingOwnerGender: gender,
            postingId,
            postingHeading: posting.heading
        }));

    const onUnhideInGooglePlay = () => {
        dispatch(confirmBox({
            message: t("unhide-post-google-play", {heading: posting.heading}),
            yes: t("unhide"),
            no: t("cancel"),
            onYes: sheriffOrderDelete({nodeName: ownerName, feedName: "timeline", postingId}),
            variant: "success"
        }));
    };

    const postingHref = ut`/post/${posting.id}`;
    return (
        <DropdownMenuItems items={[
            {
                title: t("copy-link"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onCopyLink,
                show: !originalDeleted
            },
            {
                title: t("copy-text"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onCopyText,
                show: true
            },
            {
                title: t("follow-comments"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onFollowComments,
                show: homeOwnerName != null && !followingComments && !originalDeleted
            },
            {
                title: t("unfollow-comments"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onUnfollowComments,
                show: followingComments && !originalDeleted
            },
            {
                divider: true
            },
            {
                title: t("edit"),
                nodeName: REL_HOME,
                href: ut`/compose?id=${postingId}`,
                show: postingEditable
            },
            {
                title: story != null && !story.pinned ? t("pin") : t("unpin"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onPin,
                show: storyEditable
            },
            {
                title: t("change-date-time"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onChangeDate,
                show: (posting.receiverName == null || feedName === "timeline") && storyEditable
            },
            {
                title: t("add-to-favorites"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onAddToFavorites,
                show: postingSaveable && favoritesStory == null
            },
            {
                title: t("remove-from-favorites"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onRemoveFromFavorites,
                show: postingSaveable && favoritesStory != null
            },
            {
                title: t("read-later"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onAddToReadLater,
                show: postingSaveable && readLaterStory == null
            },
            {
                title: t("remove-from-read-later"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onRemoveFromReadLater,
                show: postingSaveable && readLaterStory != null
            },
            {
                title: remindersEnabled ? t("disable-reminders") : t("enable-reminders"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onToggleReminders,
                show: postingSaveable && readLaterStory != null
            },
            {
                divider: true
            },
            {
                title: t("dont-recommend"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onDontRecommend,
                show: homeOwnerName != null && !ownPosting && !subscribed && !blocked && !notRecommended
            },
            {
                title: t("allow-recommend"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onAllowRecommend,
                show: homeOwnerName != null && !ownPosting && !subscribed && !blocked && notRecommended
            },
            {
                title: t("tune-recommendations"),
                nodeName: REL_HOME,
                href: "/settings/node#news",
                show: posting.recommended ?? false
            },
            {
                divider: true
            },
            {
                title: t("view-source"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onViewSource,
                show: !originalDeleted
            },
            {
                title: t("delete"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onDelete,
                show: postingDeletable && !isSavedFeed(feedName)
            },
            {
                divider: true
            },
            {
                title: t("show-hidden-comments"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onShowInvisibleComments,
                show: containsInvisibleComments && !showInvisibleComments
            },
            {
                title: t("hide-hidden-comments"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onHideInvisibleComments,
                show: containsInvisibleComments && showInvisibleComments
            },
            {
                divider: true
            },
            {
                title: t("hide-in-google-play"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onHideInGooglePlay,
                show: googlePlaySheriff && (!googlePlayProhibited || !googlePlayGoverned)
            },
            {
                title: t("unhide-in-google-play"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onUnhideInGooglePlay,
                show: googlePlaySheriff && (googlePlayProhibited || googlePlayGoverned)
            },
            {
                title: t("report-sheriff"),
                nodeName: REL_CURRENT,
                href: postingHref,
                onClick: onHideInGooglePlay,
                show: homeOwnerName != null && !googlePlaySheriff && !ownPosting
            }
        ]}/>
    );
}

const PostingMenu = ({posting, feedName, story, detailed}: Props) =>
    <DropdownMenu content={
        <PostingMenuItems posting={posting} feedName={feedName} story={story} detailed={detailed}/>
    } className="posting-menu"/>;

export default PostingMenu;
