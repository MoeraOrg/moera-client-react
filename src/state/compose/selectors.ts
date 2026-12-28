import { PostingFeatures } from "api";
import { ClientState } from "state/state";
import { isConnectedToHome } from "state/home/selectors";
import { getNodeFeatures } from "state/node/selectors";
import * as Browser from "ui/browser";

export function isComposeActive(state: ClientState): boolean {
    return state.compose.mode != null;
}

export function isComposePostingToBeLoaded(state: ClientState): boolean {
    return state.compose.postingId != null && state.compose.posting == null && !state.compose.loadingPosting;
}

export function isComposeDraftToBeLoaded(state: ClientState): boolean {
    return isConnectedToHome(state) && state.compose.postingId == null && state.compose.draftId != null
        && state.compose.draft == null && !state.compose.loadingDraft;
}

export function isComposeSharedTextToBeLoaded(state: ClientState): boolean {
    return state.compose.mode === "page" && state.compose.postingId == null && state.compose.draftId == null
        && state.compose.sharedText == null && Browser.isAndroidApp();
}

export function getPostingFeatures(state: ClientState): PostingFeatures | null {
    return getNodeFeatures(state)?.posting ?? null;
}

export function getComposePostingId(state: ClientState): string | null {
    return state.compose.postingId;
}

export function isComposePostingEditing(state: ClientState): boolean {
    return getComposePostingId(state) != null;
}

export function getComposeDraftId(state: ClientState): string | null {
    return state.compose.draftId;
}

export function getComposeFormId(state: ClientState): number {
    return state.compose.formId;
}

export function getComposeDraftListVersion(state: ClientState): number {
    return state.compose.draftListVersion;
}

export function isComposeDraftListToBeLoaded(state: ClientState): boolean {
    return isConnectedToHome(state) && state.compose.postingId == null && !isComposeDraftListRequested(state);
}

export function isComposeDraftListRequested(state: ClientState): boolean {
    return state.compose.loadedDraftList || state.compose.loadingDraftList;
}

export function isComposeBecameReady(state: ClientState): boolean {
    return !state.compose.ready
        && ((state.compose.postingId == null && state.compose.posting == null)
            || (state.compose.postingId != null && state.compose.posting != null))
        && !state.compose.loadingPosting
        && ((state.compose.draftId == null && state.compose.draft == null)
            || (state.compose.draftId != null && state.compose.draft != null))
        && !state.compose.loadingDraft
        && (!isComposeSharedTextToBeLoaded(state) || state.compose.sharedTextLoaded);
}

export function isComposeReady(state: ClientState): boolean {
    return state.compose.ready;
}
