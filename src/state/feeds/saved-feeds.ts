export type SavedFeedName = "favorites" | "read-later";

export function isSavedFeed(feedName: string | null | undefined): feedName is SavedFeedName {
    return feedName === "favorites" || feedName === "read-later";
}
