import { conj, trigger } from "state/trigger";
import { DraftAddedEvent, DraftDeletedEvent, DraftUpdatedEvent, EventAction, PostingUpdatedEvent } from "api/events";
import { getOwnerName } from "state/node/selectors";
import {
    composeConflict,
    composeDraftListItemDeleted,
    composeDraftListItemReload,
    composeDraftListLoad,
    composeDraftLoad,
    composeDraftSelect,
    composePostingLoad,
    ComposePostSucceededAction,
    composeReady,
    composeSharedTextLoad
} from "state/compose/actions";
import { jumpNear, updateLocation } from "state/navigation/actions";
import { isAtComposePage } from "state/navigation/selectors";
import {
    getComposePostingId,
    isComposeActive,
    isComposeBecameReady,
    isComposeDraftListRequested,
    isComposeDraftListToBeLoaded,
    isComposeDraftToBeLoaded,
    isComposePostingEditing,
    isComposePostingToBeLoaded,
    isComposeSharedTextToBeLoaded
} from "state/compose/selectors";
import { postingSet } from "state/postings/actions";
import { getPostingStory, hasPostingFeedReference } from "state/postings/selectors";
import { storyAdded, storyUpdated } from "state/stories/actions";
import { REL_CURRENT } from "util/rel-node-name";
import { ut } from "util/url";

export default [
    trigger(["COMPOSE_OPEN", "GO_TO_PAGE"], conj(isComposeActive, isComposePostingToBeLoaded), composePostingLoad),
    trigger(
        ["COMPOSE_OPEN", "GO_TO_PAGE", "COMPOSE_DRAFT_SELECT"],
        conj(isComposeActive, isComposeDraftToBeLoaded),
        composeDraftLoad
    ),
    trigger(
        ["COMPOSE_OPEN", "GO_TO_PAGE", "COMPOSE_DRAFT_SELECT", "EVENT_NODE_NODE_NAME_CHANGED"],
        conj(isComposeActive, isComposeDraftListToBeLoaded),
        composeDraftListLoad
    ),
    trigger("GO_TO_PAGE", conj(isAtComposePage, isComposeSharedTextToBeLoaded), composeSharedTextLoad),
    trigger(
        "COMPOSE_POST_SUCCEEDED",
        true,
        (signal: ComposePostSucceededAction) => postingSet(signal.payload.posting, REL_CURRENT)
    ),
    trigger(
        "COMPOSE_POST_SUCCEEDED",
        (state, signal: ComposePostSucceededAction) =>
            !isComposePostingEditing(state) && hasPostingFeedReference(signal.payload.posting, "timeline"),
        signal => storyAdded(REL_CURRENT, getPostingStory(signal.payload.posting, "timeline")!)
    ),
    trigger(
        "COMPOSE_POST_SUCCEEDED",
        (state, signal: ComposePostSucceededAction) =>
            isComposePostingEditing(state) && hasPostingFeedReference(signal.payload.posting, "timeline"),
        signal => storyUpdated(REL_CURRENT, getPostingStory(signal.payload.posting, "timeline")!)
    ),
    trigger(
        "COMPOSE_POST_SUCCEEDED",
        isAtComposePage,
        (signal: ComposePostSucceededAction) => jumpNear(ut`/post/${signal.payload.posting.id}`, null, null)
    ),
    trigger(
        ["COMPOSE_POST_SUCCEEDED", "COMPOSE_POSTED_ASYNC"],
        state => state.compose.mode === "embedded",
        () => composeDraftSelect(null)
    ),
    trigger(
        "EVENT_NODE_POSTING_UPDATED",
        (state, signal: EventAction<PostingUpdatedEvent>) =>
            isComposeActive(state) && getComposePostingId(state) === signal.payload.id,
        composeConflict
    ),
    trigger(
        ["COMPOSE_DRAFT_SAVED", "COMPOSE_DRAFT_SELECT", "COMPOSE_DRAFT_UNSET", "COMPOSE_DRAFT_LIST_ITEM_DELETED"],
        isAtComposePage,
        updateLocation
    ),
    trigger(
        [
            "COMPOSE_OPEN", "GO_TO_PAGE", "COMPOSE_POSTING_LOADED", "COMPOSE_POSTING_LOAD_FAILED",
            "COMPOSE_DRAFT_LOADED", "COMPOSE_DRAFT_LOAD_FAILED", "COMPOSE_DRAFT_SELECT", "COMPOSE_DRAFT_UNSET",
            "COMPOSE_DRAFT_LIST_ITEM_DELETED", "COMPOSE_SHARED_TEXT_SET", "COMPOSE_SHARED_TEXT_ABSENT"
        ],
        conj(isComposeActive, isComposeBecameReady),
        composeReady
    ),
    trigger(
        ["EVENT_HOME_DRAFT_ADDED", "EVENT_HOME_DRAFT_UPDATED"],
        (state, signal: EventAction<DraftAddedEvent> | EventAction<DraftUpdatedEvent>) =>
            signal.payload.draftType === "new-posting"
            && signal.payload.receiverName === getOwnerName(state)
            && isComposeDraftListRequested(state),
        signal => composeDraftListItemReload(signal.payload.id)
    ),
    trigger(
        "EVENT_HOME_DRAFT_DELETED",
        (state, signal: EventAction<DraftDeletedEvent>) =>
            signal.payload.draftType === "new-posting"
            && signal.payload.receiverName === getOwnerName(state)
            && isComposeDraftListRequested(state),
        signal => composeDraftListItemDeleted(signal.payload.id, false)
    )
];
