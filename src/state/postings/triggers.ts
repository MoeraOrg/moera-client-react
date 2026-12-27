import i18n from 'i18next';

import { ClientState } from "state/state";
import { trigger } from "state/trigger";
import {
    EventAction,
    PostingCommentsChangedEvent,
    PostingReactionsChangedEvent,
    PostingTotalSharingsChangedEvent,
    PostingUpdatedEvent
} from "api/events";
import {
    postingCommentsSet,
    postingLoad,
    PostingOperationsUpdatedAction,
    postingReactionLoad,
    postingReactionsReload,
    postingsMaintenance,
    postingSharingsSet
} from "state/postings/actions";
import { WithContext } from "state/action-types";
import { getPostingState, isPostingCached } from "state/postings/selectors";
import { StoryAddedAction, StoryUpdatedAction } from "state/stories/actions";
import { isFeedMomentLoaded } from "state/feeds/selectors";
import { isSavedFeed } from "state/feeds/saved-feeds";
import { isConnectedToHome, isHomeNode } from "state/home/selectors";
import { flashBox } from "state/flashbox/actions";
import { REL_CURRENT, REL_HOME } from "util/rel-node-name";

function shouldLoadStoryPosting(
    state: ClientState, signal: WithContext<StoryAddedAction | StoryUpdatedAction>
): boolean {
    const {nodeName, story: {postingId, feedName, moment, remoteNodeName, remotePostingId}} = signal.payload;

    if (postingId == null || isPostingCached(state, postingId, nodeName)) {
        return false;
    }
    if (isFeedMomentLoaded(state, nodeName, feedName, moment)) {
        return true;
    }
    // Saving can finish while the user is viewing the original or a repost on another node.
    return signal.type === "STORY_ADDED" && isSavedFeed(feedName) && isHomeNode(state, nodeName)
        && remoteNodeName != null && remotePostingId != null
        && getPostingState(state, remotePostingId, remoteNodeName) != null;
}

export default [
    trigger(
        [
            "FEED_PAST_SLICE_SET", "FEED_FUTURE_SLICE_SET", "FEED_SLICE_UPDATE", "FEED_UNSET",
            "OWNER_SWITCH", "PULSE_10MIN", "WAKE_UP"
        ],
        true,
        postingsMaintenance
    ),
    trigger(
        ["STORY_ADDED", "STORY_UPDATED"],
        shouldLoadStoryPosting,
        signal => postingLoad(signal.payload.story.postingId!, signal.payload.nodeName)
    ),
    trigger("POSTING_COMMENTS_SUBSCRIBED", true, () => flashBox(i18n.t("following-comments"))),
    trigger("POSTING_COMMENTS_UNSUBSCRIBED", true, () => flashBox(i18n.t("not-following-comments"))),
    trigger("HOME_READY", true, postingReactionsReload),
    trigger(
        "POSTING_OPERATIONS_UPDATED",
        (state, signal: PostingOperationsUpdatedAction) =>
            isPostingCached(state, signal.payload.id, signal.payload.nodeName),
        signal => postingLoad(signal.payload.id, signal.payload.nodeName)
    ),
    trigger(
        ["EVENT_NODE_POSTING_UPDATED", "EVENT_NODE_POSTING_RESTORED"],
        (state, signal: EventAction<PostingUpdatedEvent>) =>
            isPostingCached(state, signal.payload.id, REL_CURRENT),
        signal => postingLoad(signal.payload.id, REL_CURRENT)
    ),
    trigger(
        "EVENT_NODE_POSTING_REACTIONS_CHANGED",
        (state, signal: EventAction<PostingReactionsChangedEvent>) =>
            isPostingCached(state, signal.payload.id, REL_CURRENT) && isConnectedToHome(state),
        signal => postingReactionLoad(signal.payload.id, REL_CURRENT)
    ),
    trigger(
        "EVENT_HOME_POSTING_REACTIONS_CHANGED",
        (state, signal: EventAction<PostingReactionsChangedEvent>) =>
            isPostingCached(state, signal.payload.id, REL_HOME) && isConnectedToHome(state),
        signal => postingReactionLoad(signal.payload.id, REL_HOME)
    ),
    trigger(
        "EVENT_NODE_POSTING_TOTAL_SHARINGS_CHANGED",
        (state, signal: EventAction<PostingTotalSharingsChangedEvent>) =>
            isPostingCached(state, signal.payload.id, REL_CURRENT),
        signal => postingSharingsSet(signal.payload.id, signal.payload.total, REL_CURRENT)
    ),
    trigger(
        "EVENT_HOME_POSTING_TOTAL_SHARINGS_CHANGED",
        (state, signal: EventAction<PostingTotalSharingsChangedEvent>) =>
            isPostingCached(state, signal.payload.id, REL_HOME),
        signal => postingSharingsSet(signal.payload.id, signal.payload.total, REL_HOME)
    ),
    trigger(
        "EVENT_NODE_POSTING_COMMENTS_CHANGED",
        (state, signal: EventAction<PostingCommentsChangedEvent>) =>
            isPostingCached(state, signal.payload.id, REL_CURRENT),
        signal => postingCommentsSet(signal.payload.id, signal.payload.total, REL_CURRENT)
    ),
    trigger(
        "EVENT_HOME_POSTING_COMMENTS_CHANGED",
        (state, signal: EventAction<PostingCommentsChangedEvent>) =>
            isPostingCached(state, signal.payload.id, REL_HOME),
        signal => postingCommentsSet(signal.payload.id, signal.payload.total, REL_HOME)
    )
];
