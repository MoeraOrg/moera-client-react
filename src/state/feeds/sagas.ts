import i18n from 'i18next';

import {
    NameResolvingError,
    Node,
    NodeApiError,
    NodeConnectionError,
    NodeName,
    PrincipalValue,
    StoryInfo,
    SubscriptionInfo
} from "api";
import { ClientAction } from "state/action";
import {
    feedCannotBeLoaded,
    FeedFutureSliceLoadAction,
    feedFutureSliceLoadFailed,
    feedFutureSliceSet,
    FeedFutureSliceSetAction,
    FeedGeneralLoadAction,
    feedGeneralLoadFailed,
    feedGeneralSet,
    FeedPastSliceLoadAction,
    feedPastSliceLoadFailed,
    feedPastSliceSet,
    FeedPastSliceSetAction,
    feedSliceUpdate,
    FeedSliceUpdateAction,
    FeedStatusLoadAction,
    feedStatusLoadFailed,
    feedStatusSet,
    FeedStatusSetAction,
    FeedStatusUpdateAction,
    feedStatusUpdated,
    feedStatusUpdateFailed,
    FeedSubscribeAction,
    feedSubscribed,
    feedSubscribeFailed,
    FeedSubscriberSetVisibilityAction,
    feedSubscriberUpdated,
    FeedSubscriptionSetVisibilityAction,
    feedSubscriptionUpdated,
    FeedsUpdateAction,
    FeedUnsubscribeAction,
    feedUnsubscribed,
    feedUnsubscribeFailed,
    FeedVisitRecordAction,
    RecommendationAllowAction,
    RecommendationDontAction
} from "state/feeds/actions";
import { errorThrown } from "state/error/actions";
import { WithContext } from "state/action-types";
import { dispatch, select } from "state/store-sagas";
import { homeIntroduced, mutuallyIntroduced, nodeSettingsLoaded } from "state/init-barriers";
import { saga } from "state/saga";
import { isHomeNode, isHomeOwnerNameSet } from "state/home/selectors";
import { getOwnerName } from "state/node/selectors";
import { getSettingNode } from "state/settings/selectors";
import { nodeCardRecommendationsSet } from "state/nodecards/actions";
import { StoryAddedAction, storySatisfy, StoryUpdatedAction } from "state/stories/actions";
import { getAllFeeds, getFeedState } from "state/feeds/selectors";
import { fillActivityReactionsInStories } from "state/activityreactions/sagas";
import { fillBlockedOperationsInStories } from "state/blockedoperations/sagas";
import { fillSubscriptions } from "state/subscriptions/sagas";
import { flashBox } from "state/flashbox/actions";
import { loadPostingReferencesInStories } from "state/postings/sagas";
import { loadRemoteMediaInStories } from "state/remotemedia/sagas";
import { getInstantTypeDetails } from "ui/instant/instant-types";
import { absoluteNodeName, REL_HOME } from "util/rel-node-name";
import { delay } from "util/misc";

export default [
    saga(
        "FEED_GENERAL_LOAD",
        (payload, context) => `${context.homeOwnerName}:${payload.nodeName}:${payload.feedName}`,
        feedGeneralLoadSaga
    ),
    saga("FEED_SUBSCRIBE", payload => `${payload.nodeName}:${payload.feedName}`, feedSubscribeSaga),
    saga("FEED_UNSUBSCRIBE", payload => `${payload.nodeName}:${payload.feedName}`, feedUnsubscribeSaga),
    saga("FEED_SUBSCRIBER_SET_VISIBILITY", payload => payload.subscriberId, feedSubscriberSetVisibilitySaga),
    saga("FEED_SUBSCRIPTION_SET_VISIBILITY", payload => payload.subscriptionId, feedSubscriptionSetVisibilitySaga),
    saga("FEED_STATUS_LOAD", payload => `${payload.nodeName}:${payload.feedName}`, feedStatusLoadSaga),
    saga("FEED_STATUS_UPDATE", payload => `${payload.nodeName}:${payload.feedName}`, feedStatusUpdateSaga),
    saga("FEED_PAST_SLICE_LOAD", null, feedPastSliceLoadSaga),
    saga("FEED_FUTURE_SLICE_LOAD", null, feedFutureSliceLoadSaga),
    saga("FEED_STATUS_SET", payload => `${payload.nodeName}:${payload.feedName}`, feedStatusSetSaga),
    saga("FEEDS_UPDATE", "", feedsUpdateSaga),
    saga("FEED_PAST_SLICE_SET", null, feedExecuteSliceButtonsActions),
    saga("FEED_FUTURE_SLICE_SET", null, feedExecuteSliceButtonsActions),
    saga("FEED_SLICE_UPDATE", null, feedExecuteSliceButtonsActions),
    saga("STORY_ADDED", null, feedExecuteButtonsActions),
    saga("STORY_UPDATED", null, feedExecuteButtonsActions),
    saga("FEED_VISIT_RECORD", "", feedVisitRecordSaga),
    saga("RECOMMENDATION_DONT", null, recommendationDontSaga),
    saga("RECOMMENDATION_ALLOW", null, recommendationAllowSaga)
];

async function feedGeneralLoadSaga(action: WithContext<FeedGeneralLoadAction>): Promise<void> {
    await homeIntroduced();
    let {nodeName, feedName} = action.payload;
    nodeName = absoluteNodeName(nodeName, action.context);
    try {
        const info = await Node.getFeedGeneral(
            action, nodeName, feedName, ["not-found", "feed.not-found", "authentication.required"]
        );
        dispatch(feedGeneralSet(nodeName, feedName, info).causedBy(action));
    } catch (e) {
        dispatch(feedGeneralLoadFailed(nodeName, feedName).causedBy(action));
        if (!(e instanceof NodeApiError)) {
            dispatch(errorThrown(e));
        }
    }
}

export async function nodeFeedSubscribe(
    action: WithContext<ClientAction>, nodeName: string, feedName: string
): Promise<{subscription: SubscriptionInfo, created: boolean} | null> {
    const LOCAL_FEED_NAME = "news";
    const ALREADY_EXISTS = "subscription.already-exists";

    try {
        const subscription = await Node.createSubscription(
            action,
            REL_HOME,
            {
                type: "feed",
                feedName: LOCAL_FEED_NAME,
                remoteNodeName: nodeName,
                remoteFeedName: feedName
            },
            [ALREADY_EXISTS]
        );
        return {subscription, created: true};
    } catch (e) {
        if (!(e instanceof NodeApiError) || e.errorCode !== ALREADY_EXISTS) {
            throw e;
        }
    }

    const subscriptions = await Node.searchSubscriptions(
        action, REL_HOME, {type: "feed", feeds: [{nodeName: NodeName.expand(nodeName), feedName}]}
    );
    const subscription = subscriptions.find(sub => sub.feedName === LOCAL_FEED_NAME);
    return subscription != null ? {subscription, created: false} : null;
}

async function feedSubscribeSaga(action: WithContext<FeedSubscribeAction>): Promise<void> {
    await homeIntroduced();
    const {nodeName, feedName, storyId, silent = false} = action.payload;
    try {
        const result = await nodeFeedSubscribe(action, nodeName, feedName);
        if (result == null) {
            dispatch(feedSubscribeFailed(nodeName, feedName).causedBy(action));
            return;
        }
        const {subscription, created} = result;
        if (created && !silent) {
            dispatch(flashBox(i18n.t("you-subscribed")).causedBy(action));
        }
        dispatch(feedSubscribed(nodeName, subscription, created).causedBy(action));
        if (storyId != null) {
            dispatch(storySatisfy(REL_HOME, "instant", storyId).causedBy(action));
        }
    } catch (e) {
        dispatch(feedSubscribeFailed(nodeName, feedName).causedBy(action));
        dispatch(errorThrown(e));
    }
}

async function feedUnsubscribeSaga(action: WithContext<FeedUnsubscribeAction>): Promise<void> {
    await homeIntroduced();
    const {nodeName, feedName, subscriptionId} = action.payload;
    try {
        const contact = await Node.deleteSubscription(action, REL_HOME, subscriptionId);
        dispatch(flashBox(i18n.t("you-no-longer-subscribed")).causedBy(action));
        dispatch(feedUnsubscribed(nodeName, feedName, contact).causedBy(action));
    } catch (e) {
        dispatch(feedUnsubscribeFailed(nodeName, feedName).causedBy(action));
        dispatch(errorThrown(e));
    }
}

export async function nodeFeedSubscriberSetVisibility(
    action: WithContext<ClientAction>, subscriberId: string, visible: boolean
): Promise<void> {
    const {homeOwnerName} = action.context;

    if (homeOwnerName == null) { // Should not be called in any case
        return;
    }

    const view: PrincipalValue = visible ? "unset" : "private";
    const subscriber = await Node.updateSubscriber(action, REL_HOME, subscriberId, {adminOperations: {view}});
    dispatch(feedSubscriberUpdated(homeOwnerName, subscriber).causedBy(action));

    if (subscriber.feedName == null) {
        return;
    }

    const subscriptions = await Node.searchSubscriptions(
        action, REL_HOME,
        {type: "feed" as const, feeds: [{nodeName: subscriber.nodeName, feedName: subscriber.feedName}]}
    );
    if (subscriptions.length > 0) {
        const subscription = await Node.updateSubscription(
            action, subscriber.nodeName, subscriptions[0].id, {operations: {view}}
        );
        dispatch(feedSubscriptionUpdated(subscriber.nodeName, subscription).causedBy(action));
    }
}

async function feedSubscriberSetVisibilitySaga(action: WithContext<FeedSubscriberSetVisibilityAction>): Promise<void> {
    await homeIntroduced();
    const {subscriberId, visible} = action.payload;
    const {homeOwnerName} = action.context;

    if (homeOwnerName == null) {
        return;
    }

    try {
        await nodeFeedSubscriberSetVisibility(action, subscriberId, visible);
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

export async function nodeFeedSubscriptionSetVisibility(
    action: WithContext<ClientAction>, subscriptionId: string, visible: boolean
): Promise<void> {
    const {homeOwnerName} = action.context;

    if (homeOwnerName == null) { // Should not be called in any case
        return;
    }

    const view: PrincipalValue = visible ? "public" : "private";
    const subscription = await Node.updateSubscription(action, REL_HOME, subscriptionId, {operations: {view}});
    dispatch(feedSubscriptionUpdated(homeOwnerName, subscription).causedBy(action));
}

async function feedSubscriptionSetVisibilitySaga(
    action: WithContext<FeedSubscriptionSetVisibilityAction>
): Promise<void> {
    await homeIntroduced();
    const {subscriptionId, visible} = action.payload;
    const {homeOwnerName} = action.context;

    if (homeOwnerName == null) {
        return;
    }

    try {
        await nodeFeedSubscriptionSetVisibility(action, subscriptionId, visible);
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function feedStatusLoadSaga(action: WithContext<FeedStatusLoadAction>): Promise<void> {
    await homeIntroduced();
    let {nodeName, feedName} = action.payload;
    nodeName = absoluteNodeName(nodeName, action.context);
    try {
        const status = await Node.getFeedStatus(
            action, nodeName, feedName, ["not-found", "feed.not-found", "authentication.required"]
        );
        dispatch(feedStatusSet(nodeName, feedName, status).causedBy(action));
    } catch (e) {
        dispatch(feedStatusLoadFailed(nodeName, feedName).causedBy(action));
        if (!(e instanceof NodeApiError)) {
            dispatch(errorThrown(e));
        }
    }
}

async function feedStatusUpdateSaga(action: WithContext<FeedStatusUpdateAction>): Promise<void> {
    let {nodeName, feedName, viewed, read, before} = action.payload;
    nodeName = absoluteNodeName(nodeName, action.context);

    dispatch(feedStatusUpdated(nodeName, feedName, viewed, read, before).causedBy(action));
    if (nodeName && select(state => isHomeNode(state, nodeName))) {
        try {
            const status = await Node.updateFeedStatus(action, nodeName, feedName, {viewed, read, before});
            dispatch(feedStatusSet(nodeName, feedName, status).causedBy(action));
        } catch {
            dispatch(feedStatusUpdateFailed(nodeName, feedName).causedBy(action));
        }
    }
}

async function feedPastSliceLoadSaga(action: WithContext<FeedPastSliceLoadAction>): Promise<void> {
    await homeIntroduced();
    let {nodeName, feedName} = action.payload;
    nodeName = absoluteNodeName(nodeName, action.context);
    try {
        const before = (select(state => getFeedState(state, nodeName, feedName))).after;
        const slice = await Node.getFeedSlice(
            action, nodeName, feedName, null, before, 20, ["not-found", "feed.not-found"]
        );
        await fillActivityReactionsInStories(action, slice.stories, nodeName);
        await fillBlockedOperationsInStories(action, slice.stories, nodeName);
        dispatch(feedPastSliceSet(
            nodeName, feedName, slice.stories, slice.before, slice.after, slice.totalInPast, slice.totalInFuture
        ).causedBy(action));
        loadRemoteMediaInStories(action, slice.stories);
        loadPostingReferencesInStories(action, slice.stories, nodeName);
        await fillSubscriptions(action, slice.stories);
    } catch (e) {
        if (e instanceof NodeApiError || e instanceof NodeConnectionError || e instanceof NameResolvingError) {
            dispatch(feedCannotBeLoaded(nodeName, feedName).causedBy(action));
        } else {
            dispatch(feedPastSliceLoadFailed(nodeName, feedName).causedBy(action));
            dispatch(errorThrown(e));
        }
    }
}

async function feedFutureSliceLoadSaga(action: WithContext<FeedFutureSliceLoadAction>): Promise<void> {
    await homeIntroduced();
    let {nodeName, feedName} = action.payload;
    nodeName = absoluteNodeName(nodeName, action.context);
    try {
        const after = (select(state => getFeedState(state, nodeName, feedName))).before;
        const slice = await Node.getFeedSlice(
            action, nodeName, feedName, after, null, 20, ["not-found", "feed.not-found"]
        );
        await fillActivityReactionsInStories(action, slice.stories, nodeName);
        await fillBlockedOperationsInStories(action, slice.stories, nodeName);
        dispatch(feedFutureSliceSet(
            nodeName, feedName, slice.stories, slice.before, slice.after, slice.totalInPast, slice.totalInFuture
        ).causedBy(action));
        loadRemoteMediaInStories(action, slice.stories);
        loadPostingReferencesInStories(action, slice.stories, nodeName);
        await fillSubscriptions(action, slice.stories);
    } catch (e) {
        if (e instanceof NodeApiError || e instanceof NodeConnectionError || e instanceof NameResolvingError) {
            dispatch(feedCannotBeLoaded(nodeName, feedName).causedBy(action));
        } else {
            dispatch(feedFutureSliceLoadFailed(nodeName, feedName).causedBy(action));
            dispatch(errorThrown(e));
        }
    }
}

async function feedStatusSetSaga(action: WithContext<FeedStatusSetAction>): Promise<void> {
    await homeIntroduced();
    let {nodeName, feedName} = action.payload;
    nodeName = absoluteNodeName(nodeName, action.context);
    await delay(5000); // Wait for events to make updates, so re-fetching may not be needed
    const feedState = select(state => getFeedState(state, nodeName, feedName));
    if (feedState.status.lastMoment != null && feedState.before >= Number.MAX_SAFE_INTEGER
        && feedState.stories.length > 0 && feedState.status.lastMoment > feedState.stories[0].moment
    ) {
        await feedUpdateSlice(action, nodeName, feedName, Number.MAX_SAFE_INTEGER, feedState.stories[0].moment);
    }
}

async function feedsUpdateSaga(action: WithContext<FeedsUpdateAction>): Promise<void> {
    await homeIntroduced();
    const state = select();
    for (const {nodeName, feedName} of getAllFeeds(state)) {
        if (feedName !== "timeline" && !isHomeNode(state, nodeName)) {
            continue;
        }
        try {
            const status = await Node.getFeedStatus(action, nodeName, feedName);
            dispatch(feedStatusSet(nodeName, feedName, status).causedBy(action));
        } catch (e) {
            dispatch(errorThrown(e));
        }
        let {before, after} = select(state => getFeedState(state, nodeName, feedName));
        await feedUpdateSlice(action, nodeName, feedName, before, after);
    }
}

async function feedVisitRecordSaga(action: WithContext<FeedVisitRecordAction>): Promise<void> {
    await mutuallyIntroduced();
    const state = select();
    const nodeName = getOwnerName(state);

    if (nodeName == null || !isHomeOwnerNameSet(state) || isHomeNode(state, nodeName)) {
        return;
    }

    try {
        await Node.recordVisitedNode(action, REL_HOME, {nodeName});
    } catch {
        // Ignore failures; visited-node history is not critical.
    }
}

async function feedUpdateSlice(
    action: WithContext<ClientAction>, nodeName: string, feedName: string, before: number, after: number
): Promise<void> {
    try {
        while (before > after && after < Number.MAX_SAFE_INTEGER) {
            const slice = await Node.getFeedSlice(action, nodeName, feedName, after, null, 20);
            await fillActivityReactionsInStories(action, slice.stories, nodeName);
            dispatch(feedSliceUpdate(
                nodeName, feedName, slice.stories, slice.before, slice.after, slice.totalInPast, slice.totalInFuture
            ).causedBy(action));
            loadRemoteMediaInStories(action, slice.stories);
            loadPostingReferencesInStories(action, slice.stories, nodeName);
            await fillSubscriptions(action, slice.stories);
            if (after === slice.before) {
                break;
            }
            after = slice.before;
        }
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

function feedExecuteSliceButtonsActions(
    action: WithContext<FeedPastSliceSetAction | FeedFutureSliceSetAction | FeedSliceUpdateAction>
): void {
    for (const story of action.payload.stories) {
        executeStoryButtonsActions(story, action);
    }
}

function feedExecuteButtonsActions(action: WithContext<StoryAddedAction | StoryUpdatedAction>): void {
    const {story} = action.payload;
    executeStoryButtonsActions(story, action);
}

function executeStoryButtonsActions(story: StoryInfo, cause: WithContext<ClientAction>): void {
    const details = getInstantTypeDetails(story.storyType);
    if (details?.buttonsAction != null) {
        const storyActions = details.buttonsAction(story, cause.context);
        if (storyActions != null) {
            if (Array.isArray(storyActions)) {
                for (const storyAction of storyActions) {
                    dispatch(storyAction.causedBy(cause));
                }
            } else {
                dispatch(storyActions.causedBy(cause));
            }
        }
    }
}

async function recommendationDontSaga(action: WithContext<RecommendationDontAction>): Promise<void> {
    await mutuallyIntroduced();
    if (!await nodeSettingsLoaded()) {
        return;
    }
    const {receiverName, deleteAll} = action.payload;

    const sourceName = select(state => getSettingNode(state, "recommendations.source") as string);
    if (!sourceName?.trim()) {
        return;
    }

    try {
        await Node.excludeNodeFromRecommendations(action, sourceName, receiverName);
        dispatch(nodeCardRecommendationsSet(receiverName, true).causedBy(action));
        dispatch(flashBox(i18n.t("recommendation-settings-updated")).causedBy(action));
        if (deleteAll) {
            await Promise.all([
                Node.deleteFeedStories(action, REL_HOME, "news", "posting-added", receiverName, null, null, true),
                Node.deleteFeedStories(action, REL_HOME, "explore", "posting-added", receiverName, null, null, true)
            ]);
        }
    } catch (e) {
        dispatch(errorThrown(e));
    }
}

async function recommendationAllowSaga(action: WithContext<RecommendationAllowAction>): Promise<void> {
    await mutuallyIntroduced();
    if (!await nodeSettingsLoaded()) {
        return;
    }
    const {receiverName} = action.payload;

    const sourceName = select(state => getSettingNode(state, "recommendations.source") as string);
    if (!sourceName?.trim()) {
        return;
    }

    try {
        await Node.allowNodeInRecommendations(action, sourceName, receiverName);
        dispatch(nodeCardRecommendationsSet(receiverName, false).causedBy(action));
        dispatch(flashBox(i18n.t("recommendation-settings-updated")).causedBy(action));
    } catch (e) {
        dispatch(errorThrown(e));
    }
}
