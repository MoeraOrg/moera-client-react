import { DraftInfo, PostingInfo } from "api";
import type { SharedTextType } from "api/android/types";

export interface ExtDraftInfo extends DraftInfo {
    subject: string | null;
    text: string | null;
    subjectHtml: string | null;
}

export interface DraftPostingInfo extends PostingInfo {
    subjectHtml: string | null;
}

export interface ComposePostingState {
    postingId: string | null;
    posting: DraftPostingInfo | null;
    loadingPosting: boolean;
    conflict: boolean;
    beingPosted: boolean;
    draftId: string | null;
    draft: ExtDraftInfo | null;
    loadingDraft: boolean;
    savingDraft: boolean;
    savedDraft: boolean;
    sharedSubject: string | null;
    sharedText: string | null;
    sharedTextType: SharedTextType | null;
    sharedTextNoLinkPreviews: boolean;
    sharedTextLoaded: boolean;
    ready: boolean;
    showPreview: boolean;
}

export interface ComposeDraftListState {
    // Shared by all forms for the current receiving node.
    draftListVersion: number;
    draftList: ExtDraftInfo[];
    loadingDraftList: boolean;
    loadedDraftList: boolean;
    // Changes received during the initial load take precedence over its response. Null marks a deletion.
    pendingDraftChanges: Record<string, DraftInfo | null>;
}

export type ComposeState = ComposePostingState & ComposeDraftListState & {
    mode: "page" | "embedded" | null;
    formId: number;
}
