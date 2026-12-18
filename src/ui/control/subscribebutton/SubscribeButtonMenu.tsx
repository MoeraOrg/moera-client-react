import React from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { tGender } from "i18n";
import { SHERIFF_GOOGLE_PLAY_TIMELINE } from "sheriffs";
import { ClientState } from "state/state";
import { getHomeFriendsId, getHomeOwnerGender, getHomeOwnerName } from "state/home/selectors";
import { getOwnerName, isPrincipalIn } from "state/node/selectors";
import { sheriffListAdd, sheriffListDelete } from "state/nodecards/actions";
import { getNodeCard } from "state/nodecards/selectors";
import { feedSubscribe, feedUnsubscribe, recommendationAllow, recommendationDont } from "state/feeds/actions";
import { isFeedSheriff, isFeedSheriffMarked } from "state/feeds/selectors";
import { friendshipUpdate } from "state/people/actions";
import { openFriendGroupsDialog } from "state/friendgroupsdialog/actions";
import { openAskDialog } from "state/askdialog/actions";
import { openPeopleHideDialog } from "state/peoplehidedialog/actions";
import { openBlockDialog } from "state/blockdialog/actions";
import { openSheriffOrderDialog, sheriffOrderDelete } from "state/sherifforderdialog/actions";
import { confirmBox } from "state/confirmbox/actions";
import { useDispatcher } from "ui/hook";
import { Button, DropdownMenuItems } from "ui/control";
import { MenuItem } from "ui/control/dropdownmenu/dropdown-menu-types";
import { REL_CURRENT } from "util/rel-node-name";
import { formatFullName } from "util/names";

interface Props {
    nodeName: string;
    feedName: string;
    addon?: MenuItem[];
    buttonOnly?: boolean;
}

export default function SubscribeButtonMenu({nodeName, feedName, addon, buttonOnly = false}: Props) {
    const card = useSelector((state: ClientState) => getNodeCard(state, nodeName));
    const homeGender = useSelector(getHomeOwnerGender);
    const friendsId = useSelector(getHomeFriendsId);
    const ownerName = useSelector(getOwnerName);
    const googlePlayGoverned = useSelector((state: ClientState) =>
        isFeedSheriff(state, REL_CURRENT, "timeline", SHERIFF_GOOGLE_PLAY_TIMELINE)
    );
    const googlePlaySheriff = useSelector((state: ClientState) =>
        getHomeOwnerName(state) === SHERIFF_GOOGLE_PLAY_TIMELINE
    );
    const googlePlayMarked = useSelector((state: ClientState) =>
        isFeedSheriffMarked(state, REL_CURRENT, "timeline", SHERIFF_GOOGLE_PLAY_TIMELINE)
    );
    const dispatch = useDispatcher();

    const fullName = card?.details.profile.fullName ?? null;
    const gender = card?.details.profile.gender;
    const blogName = formatFullName(nodeName, fullName);
    const subscribing = card?.subscription.subscribing ?? false;
    const unsubscribing = card?.subscription.unsubscribing ?? false;
    const subscriber = card?.subscription.subscriber;
    const subscription = card?.subscription.subscription;
    const friendGroups = card?.friendship.groups;
    const remoteFriendGroups = card?.friendship.remoteGroups;
    const updatingFriendship = card?.friendship.updating;
    const blockedList = card?.blocking.blocked;
    const blockedByList = card?.blocking.blockedBy;
    const notRecommended = card?.recommendations.excluded ?? false;

    const {t} = useTranslation();

    const onSubscribe = () => dispatch(feedSubscribe(nodeName, feedName));

    const onUnsubscribe = () => {
        if (subscription != null) {
            dispatch(feedUnsubscribe(nodeName, feedName, subscription.id));
        }
    }

    const onAddFriend = () => {
        if (friendsId != null) {
            dispatch(friendshipUpdate(nodeName, [friendsId]));
        }
    }

    const onFriendGroups = () => dispatch(openFriendGroupsDialog(nodeName));

    const onUnfriend = () => dispatch(friendshipUpdate(nodeName, null));

    const onAskDialog = () => dispatch(openAskDialog(nodeName));

    const onHideDialog = () => dispatch(openPeopleHideDialog(nodeName, feedName));

    const onBlockDialog = () => dispatch(openBlockDialog(nodeName, fullName, null, null, blockedList ?? []));

    const onDontRecommend = () => {
        dispatch(confirmBox({
            message: t("dont-recommend-user", {name: formatFullName(nodeName, fullName)}),
            yes: t("dont-recommend"),
            no: t("cancel"),
            onYes: deleteAll => nodeName ? recommendationDont(nodeName, deleteAll) : null,
            variant: "danger",
            dontShowAgain: t("delete-all-his-recommended", {gender: gender}),
            dontShowAgainBox: true
        }));
    }

    const onAllowRecommend = () => dispatch(recommendationAllow(nodeName));

    const onHideInGooglePlay = () =>
        dispatch(openSheriffOrderDialog({nodeName, fullName, feedName: "timeline"}));

    const onUnhideInGooglePlay = () => {
        dispatch(confirmBox({
            message: t("unhide-blog-google-play", {"name": blogName}),
            yes: t("unhide"),
            no: t("cancel"),
            onYes: sheriffOrderDelete({nodeName, feedName: "timeline"}),
            variant: "success"
        }));
    };

    const onHideContentInGooglePlay = () => {
        dispatch(confirmBox({
            message: t("hide-content-user-in-google-play", {"name": blogName}),
            yes: t("hide"),
            no: t("cancel"),
            onYes: sheriffListAdd(nodeName),
            variant: "danger"
        }));
    };

    const onUnhideContentInGooglePlay = () => {
        dispatch(confirmBox({
            message: t("unhide-content-user-in-google-play", {"name": blogName}),
            yes: t("unhide"),
            no: t("cancel"),
            onYes: sheriffListDelete(nodeName),
            variant: "success"
        }));
    };

    const subscribed = subscription != null;
    const subscribedToMe = subscriber != null;

    const loading = (!subscribed ? subscribing : unsubscribing) || updatingFriendship;
    if (loading) {
        return <Button variant="outline-primary" size="sm" className="subscribe-button" loading={loading}/>;
    }

    const subscriptionCaption = subscribed
        ? (subscribedToMe ? t("mutually-subscribed") : t("subscribed", {"gender": tGender(homeGender)}))
        : (subscribedToMe ? t("subscribed-to-me", {"gender": tGender(subscriber?.contact?.gender)}) : null);

    const friend = friendGroups != null && friendGroups.length > 0;
    const friendOf = remoteFriendGroups != null && remoteFriendGroups.length > 0;
    const friendCaption = friend
        ? (friendOf ? t("mutual-friends") : t("friend"))
        : (friendOf ? t("in-friends") : null)

    const blocked = blockedList != null && blockedList.length > 0;
    const blockedBy = blockedByList != null && blockedByList.length > 0;
    const blockedCaption = blocked
        ? t("blocked")
        : (blockedBy ? t("in-blocked") : null)

    return (
        <DropdownMenuItems items={[
            {
                caption: subscriptionCaption ?? t("not-subscribed", {"gender": tGender(homeGender)}),
                show: subscriptionCaption != null || friendCaption != null
            },
            {
                title: !subscribedToMe ? t("subscribe") : t("subscribe-back"),
                nodeName,
                href: "/",
                onClick: onSubscribe,
                show: !subscribed && (subscribedToMe || friendCaption != null || buttonOnly)
            },
            {
                title: t("unsubscribe"),
                nodeName,
                href: "/",
                onClick: onUnsubscribe,
                show: subscribed && isPrincipalIn("delete", subscription, "admin", "admin")
            },
            {
                divider: true
            },
            {
                caption: friendCaption ?? "",
                show: friendCaption != null
            },
            {
                title: t("add-friend"),
                nodeName,
                href: "/",
                onClick: onAddFriend,
                show: !friend && !blocked
            },
            {
                title: t("friend-groups"),
                nodeName,
                href: "/",
                onClick: onFriendGroups,
                opensDialog: true,
                show: friend
            },
            {
                title: t("unfriend"),
                nodeName,
                href: "/",
                onClick: onUnfriend,
                show: friend
            },
            {
                divider: true
            },
            {
                title: t("ask"),
                nodeName,
                href: "/",
                onClick: onAskDialog,
                opensDialog: true,
                show: !blocked && !blockedBy && (!subscribedToMe || !friendOf)
            },
            {
                title: t("privacy"),
                nodeName,
                href: "/",
                onClick: onHideDialog,
                opensDialog: true,
                show: subscribed || subscribedToMe || friend
            },
            {
                divider: true
            },
            {
                caption: blockedCaption ?? "",
                show: blockedCaption != null
            },
            {
                title: !blocked ? t("block") : t("blocking"),
                nodeName,
                href: "/",
                onClick: onBlockDialog,
                opensDialog: true,
                show: true
            },
            {
                divider: true
            },
            {
                title: t("dont-recommend"),
                nodeName,
                href: "/",
                onClick: onDontRecommend,
                show: !subscribed && !blocked && !notRecommended
            },
            {
                title: t("allow-recommend"),
                nodeName,
                href: "/",
                onClick: onAllowRecommend,
                show: !subscribed && !blocked && notRecommended
            },
            {
                divider: true
            },
            {
                caption: t("not-accept-sheriff-governance"),
                show: nodeName === ownerName && googlePlaySheriff && !googlePlayGoverned
            },
            {
                caption: t("banned-android-google-play"),
                show: nodeName === ownerName && googlePlaySheriff && googlePlayMarked
            },
            {
                caption: t("banned-content-android-google-play"),
                show: nodeName === ownerName && googlePlaySheriff && card?.sheriffList.blocked === true
            },
            {
                title: t("hide-in-google-play"),
                nodeName,
                href: "/",
                onClick: onHideInGooglePlay,
                show: nodeName === ownerName && googlePlaySheriff && (!googlePlayMarked || !googlePlayGoverned)
            },
            {
                title: t("unhide-in-google-play"),
                nodeName,
                href: "/",
                onClick: onUnhideInGooglePlay,
                show: nodeName === ownerName && googlePlaySheriff && (googlePlayMarked || !googlePlayGoverned)
            },
            {
                title: t("hide-content-in-google-play"),
                nodeName,
                href: "/",
                onClick: onHideContentInGooglePlay,
                show: nodeName === ownerName && googlePlaySheriff && card?.sheriffList.blocked === false
            },
            {
                title: t("unhide-content-in-google-play"),
                nodeName,
                href: "/",
                onClick: onUnhideContentInGooglePlay,
                show: nodeName === ownerName && googlePlaySheriff && card?.sheriffList.blocked === true
            },
            {
                divider: true
            },
            ...(addon ?? [])
        ]}/>
    );
}
