import React from 'react';
import { useSelector } from 'react-redux';

import { ClientReactionInfo } from "api";
import { ClientState } from "state/state";
import { postingReact, postingReactionDelete } from "state/postings/actions";
import { isHomeNode } from "state/home/selectors";
import { getLightboxMediaPostingId, getLightboxNodeName } from "state/lightbox/selectors";
import { getPosting } from "state/postings/selectors";
import { getSetting } from "state/settings/selectors";
import { useDispatcher, useIsTinyScreen } from "ui/hook";
import { ReactionButton } from "ui/control";
import { useLightboxWindow } from "ui/lightbox/lightbox-window-context";
import { msThumbDown, msThumbUp } from "ui/material-symbols";
import PostingReactions from "ui/posting/PostingReactions";
import "./LightboxReactions.css";

export default function LightboxReactions() {
    const nodeName = useSelector(getLightboxNodeName);
    const posting = useSelector((state: ClientState) =>
        getPosting(state, getLightboxMediaPostingId(state), nodeName)
    );
    const ownPosting = useSelector((state: ClientState) => posting != null && isHomeNode(state, posting.ownerName));
    const enableSelf = useSelector((state: ClientState) =>
        getSetting(state, "posting.reactions.self.enabled") as boolean
    );
    const dispatch = useDispatcher();
    const tinyScreen = useIsTinyScreen();
    const {dir} = useLightboxWindow();
    const placement = tinyScreen ? "bottom" : dir === "rtl" ? "right" : "left";

    if (posting == null) {
        return null;
    }

    const onReactionAdd = (negative: boolean, emoji: number) =>
        dispatch(postingReact(posting.id, negative, emoji, nodeName));

    const onReactionDelete = () => dispatch(postingReactionDelete(posting.id, nodeName));

    const cr = posting.clientReaction || {} as ClientReactionInfo;
    const hide = ownPosting && !enableSelf && !cr.emoji;
    return (
        <div className="lightbox-reactions">
            <PostingReactions nodeName={nodeName} postingId={posting.id} reactions={posting.reactions}/>
            {!hide &&
                <ReactionButton
                    icon={msThumbUp}
                    className="lightbox-reaction-button positive"
                    invisible={cr.emoji != null && cr.negative}
                    negative={false}
                    emoji={!cr.negative ? cr.emoji : null}
                    targetGender={posting.ownerGender}
                    rejected={posting.rejectedReactions?.positive}
                    placement={placement}
                    onReactionAdd={onReactionAdd}
                    onReactionDelete={onReactionDelete}
                />
            }
            {!hide &&
                <ReactionButton
                    icon={msThumbDown}
                    className="lightbox-reaction-button negative"
                    invisible={cr.emoji != null && !cr.negative}
                    negative={true}
                    emoji={cr.negative ? cr.emoji : null}
                    targetGender={posting.ownerGender}
                    rejected={posting.rejectedReactions?.negative}
                    placement={placement}
                    onReactionAdd={onReactionAdd}
                    onReactionDelete={onReactionDelete}
                />
            }
        </div>
    );
}
