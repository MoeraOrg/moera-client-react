import React from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ClientReactionInfo, CommentInfo } from "api";
import { ClientState } from "state/state";
import { isHomeNode } from "state/home/selectors";
import { isPermitted, IsPermittedOptions } from "state/node/selectors";
import { getSetting } from "state/settings/selectors";
import { getCommentsReceiverFeatures, getDetailedPosting } from "state/detailedposting/selectors";
import { msThumbDown, msThumbUp } from "ui/material-symbols";
import CommentReactionButton from "ui/comment/CommentReactionButton";
import CommentReplyButton from "ui/comment/CommentReplyButton";
import CommentShareButton from "ui/comment/CommentShareButton";

interface Props {
    nodeName: string;
    postingId: string;
    comment: CommentInfo;
}

export default function CommentButtons({nodeName, postingId, comment}: Props) {
    const options: Partial<IsPermittedOptions> = {
        objectSourceName: nodeName,
        objectSourceFeatures: useSelector(getCommentsReceiverFeatures)
    };
    const ownComment = useSelector((state: ClientState) => isHomeNode(state, comment.ownerName));
    const commentingAllowed = useSelector((state: ClientState) =>
        isPermitted("addComment", getDetailedPosting(state), "signed", state, options)
    );
    const enableSelf = useSelector((state: ClientState) =>
        getSetting(state, "comment.reactions.self.enabled") as boolean
    );
    const reactionsEnabled = useSelector((state: ClientState) =>
        isPermitted("addReaction", comment, "signed", state, options)
    );
    const reactionsNegativeEnabled = useSelector((state: ClientState) =>
        isPermitted("addNegativeReaction", comment, "signed", state, options)
    );
    const {t} = useTranslation();

    const cr = comment.clientReaction || {} as ClientReactionInfo;
    const hideAll = !reactionsEnabled || (ownComment && !enableSelf && !cr.emoji);
    const hidePositive = hideAll || (cr.emoji != null && cr.negative);
    const hideNegative = hideAll || !reactionsNegativeEnabled || (cr.emoji != null && !cr.negative);
    return (
        <div className="comment-buttons">
            <CommentReactionButton
                icon={msThumbUp}
                caption={t("support")}
                invisible={hidePositive}
                id={comment.id}
                negative={false}
                emoji={!cr.negative ? cr.emoji : null}
                targetGender={comment.ownerGender}
                rejected={comment.rejectedReactions?.positive}
            />
            <CommentReactionButton
                icon={msThumbDown}
                caption={t("oppose")}
                invisible={hideNegative}
                id={comment.id}
                negative={true}
                emoji={cr.negative ? cr.emoji : null}
                targetGender={comment.ownerGender}
                rejected={comment.rejectedReactions?.negative}
            />
            {commentingAllowed &&
                <CommentReplyButton
                    id={comment.id}
                    ownerName={comment.ownerName}
                    ownerFullName={comment.ownerFullName ?? null}
                    ownerSourceUri={comment.ownerSourceUri ?? null}
                    heading={comment.heading}
                />
            }
            <CommentShareButton nodeName={nodeName} postingId={postingId} commentId={comment.id}/>
        </div>
    );
}
