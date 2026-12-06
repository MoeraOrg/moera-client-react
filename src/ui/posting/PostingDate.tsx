import React from 'react';

import { PostingInfo } from "api";
import { REL_CURRENT } from "util/rel-node-name";
import PostingUpdated from "ui/posting/PostingUpdated";
import StoryDate from "ui/story/StoryDate";
import { ut } from "util/url";

interface Props {
    posting: PostingInfo;
}

export default function PostingDate({posting}: Props) {
    const createdAt = posting.receiverCreatedAt ?? posting.createdAt;
    const publishedAt = (posting.receiverName != null ? posting.receiverPublishedAt : posting.earliestPublishedAt)
        ?? createdAt;
    const editedAt = posting.receiverEditedAt ?? posting.editedAt;
    // A downloaded copy may only have the latest revision of the original post.
    const originalEdited = posting.receiverCreatedAt != null && posting.receiverEditedAt != null
        && posting.receiverEditedAt > posting.receiverCreatedAt;
    const originalDeleted = posting.receiverDeletedAt != null;
    const nodeName = originalDeleted ? REL_CURRENT : (posting.receiverName ?? posting.ownerName);
    const postingId = originalDeleted ? posting.id : (posting.receiverPostingId ?? posting.id);

    return (
        <>
            <StoryDate publishedAt={publishedAt} nodeName={nodeName} href={ut`/post/${postingId}`} noteOld/>
            {(posting.totalRevisions > 1 || originalEdited) &&
                <PostingUpdated createdAt={createdAt} editedAt={editedAt} publishedAt={publishedAt}/>
            }
        </>
    );
}
