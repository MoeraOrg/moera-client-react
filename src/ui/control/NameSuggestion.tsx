import React from 'react';
import { useSelector } from 'react-redux';
import cx from 'classnames';

import { AvatarImage, NodeName } from "api";
import { ClientState } from "state/state";
import { getHomeOwnerAvatar, isHomeNode } from "state/home/selectors";
import { Avatar } from "ui/control";
import NodeFullName from "ui/nodename/NodeFullName";
import Jump from "ui/navigation/Jump";
import "./NameSuggestion.css";

interface Props {
    className?: string;
    index: number;
    nodeName?: string | null;
    fullName?: string | null;
    sourceUri?: string | null;
    avatar?: AvatarImage | null;
    onClick?: (index: number) => () => void;
}

export function NameSuggestion({className, index, nodeName, fullName, sourceUri, avatar, onClick}: Props) {
    const image = useSelector((state: ClientState) =>
        nodeName != null && isHomeNode(state, nodeName) ? getHomeOwnerAvatar(state) : avatar
    );
    return (
        <Jump
            dataIndex={index}
            className={cx("name-suggestion", className)}
            nodeName={nodeName ?? undefined}
            href="/"
            onNear={onClick ? onClick(index) : undefined}
            onFar={onClick ? onClick(index) : undefined}
        >
            <div className="avatar-cell">
                <Avatar avatar={image} ownerName={nodeName} size={40}/>
            </div>
            <div className="body">
                <span className="full-name">
                    <NodeFullName nodeName={nodeName} fullName={fullName} sourceUri={sourceUri}/>
                </span><br/>
                <span className="name">{NodeName.shorten(nodeName)}</span>
            </div>
        </Jump>
    );
}
