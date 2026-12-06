import React from 'react';
import { useDragOperation } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import cx from 'classnames';

import { AvatarInfo } from "api";
import { Avatar } from "ui/control";
import { Icon, msClose12 } from "ui/material-symbols";

interface Props {
    nodeName: string | null,
    avatar: AvatarInfo;
    index: number;
    active: boolean;
    onSelect: (avatar: AvatarInfo) => void;
    onDelete: (id: string) => void;
}

export default function AvatarSelectorItem({nodeName, avatar, index, active, onSelect, onDelete}: Props) {
    const {ref, handleRef} = useSortable({id: avatar.id, index});
    const {source} = useDragOperation();

    const onClick = () => {
        if (source == null) {
            onSelect(avatar);
        }
    };

    return (
        <div className={cx("item", {active: active && source == null})} ref={ref}>
            {source == null &&
                <button type="button" className="menu" onClick={() => onDelete(avatar.id)}>
                    <Icon icon={msClose12} size={12}/>
                </button>
            }
            <div ref={handleRef}>
                <Avatar avatar={avatar} ownerName={nodeName} size={100} shape="design" draggable={false}
                        onClick={onClick}/>
            </div>
        </div>
    );
}
