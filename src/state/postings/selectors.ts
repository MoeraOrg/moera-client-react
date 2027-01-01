import { FeedReference, PostingInfo, StoryInfo } from "api";
import { ClientState } from "state/state";
import { VerificationStatus } from "state/state-types";
import { getHomeOwnerName, getRelNodeNameContext, isHomeNode } from "state/home/selectors";
import { ExtPostingInfo, PostingsState, PostingState } from "state/postings/state";
import { isSheriffGoverned, isSheriffMarked } from "util/sheriff";
import { now } from "util/misc";
import { absoluteNodeName, RelNodeName } from "util/rel-node-name";
import { isMediaDirectPathExpiring } from "util/media-images";
import { MinimalStoryInfo } from "ui/types";

export function getPostingState(
    state: ClientState, id: string | null, nodeName: RelNodeName | string
): PostingState | undefined {
    if (id == null) {
        return undefined;
    }
    nodeName = absoluteNodeName(nodeName, getRelNodeNameContext(state));
    return state.postings[nodeName]?.[id];
}

export function isPostingVisitRecorded(
    state: ClientState, id: string | null, nodeName: RelNodeName | string
): boolean | undefined {
    return getPostingState(state, id, nodeName)?.visitRecorded;
}

export function getPosting(
    state: ClientState, id: string | null, nodeName: RelNodeName | string
): ExtPostingInfo | null {
    return getPostingState(state, id, nodeName)?.posting ?? null;
}

function getCopyOnNode(
    state: ClientState, original: PostingState | undefined, nodeName: string
): ExtPostingInfo | null {
    for (const ref of original?.picked ?? []) {
        if (ref.nodeName === nodeName) {
            const posting = getPosting(state, ref.postingId, nodeName);
            if (posting != null) {
                return posting;
            }
        }
    }
    return null;
}

export function getHomePostingByRemote(state: ClientState, nodeName: string, id: string): ExtPostingInfo | null {
    const home = getHomeOwnerName(state);
    if (home == null) {
        return null;
    }
    if (isHomeNode(state, nodeName)) {
        return getPosting(state, id, home);
    }
    return getCopyOnNode(state, getPostingState(state, id, nodeName), home);
}

export function getPickedPosting(
    state: ClientState, id: string, nodeName: RelNodeName | string, alternativeNodeName?: RelNodeName | string
): {posting: ExtPostingInfo; nodeName: string} | null {
    nodeName = absoluteNodeName(nodeName, getRelNodeNameContext(state));
    const postingState = state.postings[nodeName]?.[id];

    if (postingState?.posting != null) {
        return {posting: postingState.posting, nodeName};
    }

    const alternativeName = alternativeNodeName != null
        ? absoluteNodeName(alternativeNodeName, getRelNodeNameContext(state))
        : null;
    for (const name of [getHomeOwnerName(state), alternativeName]) {
        if (name == null) {
            continue;
        }
        const posting = getCopyOnNode(state, postingState, name);
        if (posting != null) {
            return {posting, nodeName: name};
        }
    }

    return null;
}

export function isPostingCached(state: ClientState, id: string | null, nodeName: RelNodeName | string): boolean {
    return id != null && !!getPosting(state, id, nodeName);
}

export function isPostingBeingDeleted(state: ClientState, id: string | null, nodeName: RelNodeName | string): boolean {
    return getPostingState(state, id, nodeName)?.deleting ?? false;
}

export function getPostingVerificationStatus(
    state: ClientState, id: string, nodeName: RelNodeName | string
): VerificationStatus | null {
    return getPostingState(state, id, nodeName)?.verificationStatus ?? null;
}

export function getPostingCommentsSubscriptionId(
    state: ClientState, id: string, nodeName: RelNodeName | string
): string | null {
    return getPostingState(state, id, nodeName)?.subscriptions?.comments ?? null;
}

export function getPostingFeedReference(
    posting: Pick<PostingInfo, "feedReferences"> | null, feedName: string
): FeedReference | null {
    return posting?.feedReferences?.filter(r => r.feedName === feedName)
        .toSorted((a, b) => b.moment - a.moment)[0] ?? null;
}

export function hasPostingFeedReference(
    posting: Pick<PostingInfo, "feedReferences"> | null, feedName: string
): boolean {
    return getPostingFeedReference(posting, feedName) != null;
}

export function getPostingCommentAddedInstantBlockId(
    state: ClientState, id: string, nodeName: RelNodeName | string
): string | null {
    return getPostingState(state, id, nodeName)?.posting?.blockedInstants
        ?.find(bi => bi.storyType === "comment-added")?.id ?? null;
}

export function getPostingPublishedAt(posting: PostingInfo): number {
    return (posting.receiverName != null ? posting.receiverPublishedAt : posting.earliestPublishedAt)
        ?? posting.receiverCreatedAt ?? posting.createdAt;
}

export function getPostingMoment(posting: Pick<PostingInfo, "feedReferences">, feedName: string): number | null {
    const ref = getPostingFeedReference(posting, feedName);
    return ref ? ref.moment : null;
}

export function getMinimalPostingStory(
    posting: PostingInfo | null, feedName: string
): MinimalStoryInfo & {feedName: string} | null {
    const ref = getPostingFeedReference(posting, feedName);
    if (ref == null) {
        return null;
    }
    const {storyId, ...story} = ref;
    return {...story, id: storyId};
}

export function getPostingStory(posting: PostingInfo, feedName: string): StoryInfo | null {
    const story = getMinimalPostingStory(posting, feedName);
    return story != null ? {...story, posting, storyType: "posting-added", createdAt: now()} : null;
}

interface FullPostingId {
    nodeName: string;
    postingId: string;
}

export function findPostingIdsByRemote(
    postings: PostingsState, remoteNodeName: string | null, remotePostingId: string | null
): FullPostingId[] {
    const ids: FullPostingId[] = [];
    for (let nodeName of Object.keys(postings)) {
        const nodePostings = postings[nodeName];
        if (nodePostings == null) {
            continue;
        }
        for (let [id, entry] of Object.entries(nodePostings)) {
            if (
                entry?.posting?.receiverName === remoteNodeName
                && entry.posting.receiverPostingId === remotePostingId
            ) {
                ids.push({nodeName, postingId: id});
            }
        }
    }
    if (remoteNodeName != null && remotePostingId != null && postings[remoteNodeName]?.[remotePostingId] != null) {
        ids.push({nodeName: remoteNodeName, postingId: remotePostingId});
    }
    return ids;
}

export function isPostingSheriff(posting: PostingInfo | null | undefined, sheriffName: string | null): boolean {
    return isSheriffGoverned(posting, sheriffName);
}

export function isPostingSheriffMarked(posting: PostingInfo | null | undefined, sheriffName: string | null): boolean {
    return isSheriffMarked(posting, sheriffName);
}

export function isPostingSheriffProhibited(
    posting: PostingInfo | null | undefined, sheriffName: string | null
): boolean {
    return !isPostingSheriff(posting, sheriffName) || isPostingSheriffMarked(posting, sheriffName);
}

export function isPostingsMediaExpiring(state: ClientState): boolean {
    for (const postings of Object.values(state.postings)) {
        if (postings == null) {
            continue;
        }
        for (const posting of Object.values(postings)) {
            const expiring = posting?.posting?.media?.find(m => isMediaDirectPathExpiring(m.media));
            if (expiring) {
                return true;
            }
        }
    }
    return false;
}
