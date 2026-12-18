import {
    BlockedByUserInfo,
    BlockedUserInfo,
    FriendGroupDetails,
    ProfileInfo,
    SubscriberInfo,
    SubscriptionInfo
} from "api";

export interface NodeCardState {
    details: {
        loading: boolean;
        loaded: boolean;
        profile: ProfileInfo;
    },
    stories: {
        loading: boolean;
        loaded: boolean;
        storiesTotal: number | null;
        lastStoryCreatedAt: number | null;
    },
    people: {
        loading: boolean;
        loaded: boolean;
        subscribersTotal: number | null;
        subscriptionsTotal: number | null;
    },
    subscription: {
        loading: boolean;
        loaded: boolean;
        subscribing: boolean;
        unsubscribing: boolean;
        subscriber: SubscriberInfo | null;
        subscription: SubscriptionInfo | null;
    },
    friendship: {
        loading: boolean;
        loaded: boolean;
        updating: boolean;
        groups: FriendGroupDetails[] | null;
        remoteGroups: FriendGroupDetails[] | null;
    },
    blocking: {
        loading: boolean;
        loaded: boolean;
        blocked: BlockedUserInfo[] | null;
        blockedBy: BlockedByUserInfo[] | null;
    },
    sheriffList: {
        loading: boolean;
        loaded: boolean;
        blocked: boolean | null;
    },
    recommendations: {
        loading: boolean;
        loaded: boolean;
        excluded: boolean | null;
    }
}

type NodeCardCardsState = Partial<Record<string, NodeCardState>>;

export interface NodeCardsState {
    cards: NodeCardCardsState;
}
