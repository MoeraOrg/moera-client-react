import * as immutable from 'object-path-immutable';

import { DraftInfo, PostingInfo } from "api";
import {
    ComposeDraftListState, ComposePostingState, ComposeState, DraftPostingInfo, ExtDraftInfo
} from "state/compose/state";
import { ClientAction } from "state/action";
import { htmlEntities, replaceEmojis, safeHtml } from "util/html";
import { notNull } from "util/misc";

const emptyPosting: ComposePostingState = {
    postingId: null,
    posting: null,
    loadingPosting: false,
    conflict: false,
    beingPosted: false,
    draftId: null,
    draft: null,
    loadingDraft: false,
    savingDraft: false,
    savedDraft: false,
    sharedSubject: null,
    sharedText: null,
    sharedTextType: null,
    sharedTextNoLinkPreviews: false,
    sharedTextLoaded: false,
    ready: false,
    showPreview: false
};

const emptyDraftList: ComposeDraftListState = {
    draftListVersion: 0,
    draftList: [],
    loadingDraftList: false,
    loadedDraftList: false,
    pendingDraftChanges: {}
};

const initialState: ComposeState = {
    ...emptyPosting,
    ...emptyDraftList,
    mode: null,
    formId: 0
};

function resetComposer(state: ComposeState, mode: ComposeState["mode"]): ComposeState {
    return {...state, ...emptyPosting, mode, formId: state.formId + 1};
}

function subjectHtml(subject: string | null | undefined): string | null {
    return subject != null ? replaceEmojis(htmlEntities(subject)) : null;
}

function buildDraftInfo(draftInfo: DraftInfo): ExtDraftInfo {
    const {bodySrc, body} = draftInfo;

    return immutable.wrap(draftInfo)
        .set("subject", bodySrc?.subject != null ? bodySrc.subject.substring(0, 64) : null)
        .set("text", bodySrc?.text != null ? bodySrc.text.substring(0, 256) : null)
        .set("subjectHtml", subjectHtml(body.subject))
        .update("body.text", text => safeHtml(text, draftInfo.media, false))
        .value() as ExtDraftInfo;
}

function sortDraftList(draftList: ExtDraftInfo[]): ExtDraftInfo[] {
    return draftList.sort((d1, d2) =>
        (d2.editedAt ?? d2.createdAt) - (d1.editedAt ?? d1.createdAt));
}

function updateDraftList(state: ComposeState, id: string, draft: DraftInfo | null): ComposeState {
    if (state.loadingDraftList) {
        return {...state, pendingDraftChanges: {...state.pendingDraftChanges, [id]: draft}};
    }
    if (!state.loadedDraftList) {
        return state;
    }
    const draftList = state.draftList.filter(item => item.id !== id);
    if (draft != null) {
        draftList.push(buildDraftInfo(draft));
        sortDraftList(draftList);
    }
    return {...state, draftList};
}

function postingToDraftPosting(posting: PostingInfo): DraftPostingInfo {
    return immutable.wrap(posting)
        .set("subjectHtml", subjectHtml(posting.body.subject))
        .update("body.text", text => safeHtml(text, posting.media, false))
        .value() as DraftPostingInfo;
}

export default (state: ComposeState = initialState, action: ClientAction): ComposeState => {
    switch (action.type) {
        case "OWNER_SWITCH":
        case "EVENT_NODE_NODE_NAME_CHANGED":
            return {...state, ...emptyDraftList, draftListVersion: state.draftListVersion + 1};

        case "GO_TO_PAGE": {
            if (action.payload.page !== "compose") {
                return state.mode === "page" ? resetComposer(state, null) : state;
            }
            const {id, draftId, text, textType, subject, noLinkPreviews} = action.payload.details;
            const next = resetComposer(state, "page");
            next.postingId = id;
            next.draftId = draftId;
            if (id == null && draftId == null) {
                next.sharedSubject = subject;
                if (text != null) {
                    next.sharedText = text;
                    next.sharedTextType = textType;
                    next.sharedTextNoLinkPreviews = noLinkPreviews;
                    next.sharedTextLoaded = true;
                }
            }
            return next;
        }

        case "COMPOSE_OPEN":
            return {...resetComposer(state, "embedded"), ...action.payload};

        case "COMPOSE_CLOSE":
            // Navigation may have opened the standalone page before the embedded editor unmounts.
            return state.mode === "embedded" ? resetComposer(state, null) : state;

        case "COMPOSE_POSTING_LOAD":
            return {
                ...state,
                loadingPosting: true
            };

        case "COMPOSE_POSTING_LOADED": {
            const {posting, draft} = action.payload;
            return {
                ...state,
                posting: postingToDraftPosting(posting),
                draftId: draft?.id ?? null,
                draft: draft != null ? buildDraftInfo(draft) : null,
                loadingPosting: false,
                formId: state.formId + 1
            };
        }

        case "COMPOSE_POSTING_LOAD_FAILED":
            return {
                ...state,
                loadingPosting: false
            };

        case "COMPOSE_CONFLICT":
            return {
                ...state,
                conflict: true
            };

        case "COMPOSE_CONFLICT_CLOSE":
            return {
                ...state,
                conflict: false
            };

        case "COMPOSE_POST":
            return {
                ...state,
                beingPosted: true
            };

        case "COMPOSE_POST_SUCCEEDED":
        case "COMPOSE_POSTED_ASYNC":
        case "COMPOSE_POST_FAILED":
            return {
                ...state,
                beingPosted: false
            };

        case "COMPOSE_DRAFT_LOAD":
            return {
                ...state,
                loadingDraft: true
            };

        case "COMPOSE_DRAFT_LOADED":
            return {
                ...state,
                draftId: action.payload.draft.id,
                draft: buildDraftInfo(action.payload.draft),
                loadingDraft: false,
                formId: state.formId + 1
            };

        case "COMPOSE_DRAFT_LOAD_FAILED":
            return {
                ...state,
                loadingDraft: false
            };

        case "COMPOSE_DRAFT_SAVE":
            return {
                ...state,
                savingDraft: true,
                savedDraft: false
            };

        case "COMPOSE_DRAFT_SAVED":
            if (action.payload.postingId === state.postingId) {
                return {
                    ...state,
                    draftId: action.payload.draft.id,
                    draft: buildDraftInfo(action.payload.draft),
                    savingDraft: false,
                    savedDraft: true
                };
            } else {
                return state;
            }

        case "COMPOSE_DRAFT_SAVE_FAILED":
            return {
                ...state,
                savingDraft: false,
                savedDraft: false
            };

        case "COMPOSE_DRAFT_LIST_LOAD":
            return {
                ...state,
                loadingDraftList: true
            };

        case "COMPOSE_DRAFT_LIST_LOADED": {
            const drafts = {
                ...Object.fromEntries(action.payload.draftList.map(draft => [draft.id, draft])),
                ...state.pendingDraftChanges
            };
            return {
                ...state,
                draftList: sortDraftList(Object.values(drafts).filter(notNull).map(buildDraftInfo)),
                pendingDraftChanges: {},
                loadingDraftList: false,
                loadedDraftList: true
            };
        }

        case "COMPOSE_DRAFT_LIST_LOAD_FAILED":
            return {
                ...state,
                pendingDraftChanges: {},
                loadingDraftList: false
            };

        case "COMPOSE_DRAFT_SELECT":
            return {
                ...state,
                ...emptyPosting,
                draftId: action.payload.id,
                formId: state.formId + 1,
                ready: action.payload.id == null
            };

        case "COMPOSE_DRAFT_LIST_ITEM_SET":
            return updateDraftList(state, action.payload.draft.id, action.payload.draft);

        case "COMPOSE_DRAFT_LIST_ITEM_DELETED": {
            const {id, resetForm} = action.payload;
            const next = updateDraftList(state, id, null);
            if (state.postingId != null || state.draftId !== id) {
                return next;
            }
            return resetForm || state.loadingDraft
                ? {...next, ...emptyPosting, formId: state.formId + 1, ready: true}
                : {...next, draftId: null, draft: null};
        }

        case "COMPOSE_DRAFT_UNSET":
            return {
                ...state,
                draftId: null,
                draft: null,
                loadingDraft: false,
                savingDraft: false,
                savedDraft: false,
                formId: action.payload.resetForm ? state.formId + 1 : state.formId
            };

        case "COMPOSE_PREVIEW":
            return {
                ...state,
                showPreview: true
            };

        case "COMPOSE_PREVIEW_CLOSE":
            return {
                ...state,
                showPreview: false
            };

        case "COMPOSE_SHARED_TEXT_SET":
            return {
                ...state,
                sharedText: action.payload.text,
                sharedTextType: action.payload.type,
                sharedTextLoaded: true
            };

        case "COMPOSE_SHARED_TEXT_ABSENT":
            return {
                ...state,
                sharedTextLoaded: true
            };

        case "COMPOSE_READY":
            return {
                ...state,
                ready: true
            };

        default:
            return state;
    }
}
