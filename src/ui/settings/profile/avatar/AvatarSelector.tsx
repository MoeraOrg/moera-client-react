import React, { useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DragDropProvider, DragEndEvent, DragOverlay } from '@dnd-kit/react';
import { RestrictToElement } from '@dnd-kit/dom/modifiers';

import { AvatarInfo } from "api";
import { Avatar, Button, Loading } from "ui/control";
import { getSortableReorder, sortableSensors } from "ui/control/sortable";
import { Icon, msAdd } from "ui/material-symbols";
import AvatarSelectorItem from "ui/settings/profile/avatar/AvatarSelectorItem";
import "./AvatarSelector.css";

interface Props {
    nodeName: string | null;
    loaded: boolean;
    loading: boolean;
    avatars: AvatarInfo[];
    active: AvatarInfo | null;
    onSelect: (avatar: AvatarInfo) => void;
    onNew: () => void;
    onDelete: (id: string) => void;
    onReorder: (activeId: string, overId: string) => void;
}

export default function AvatarSelector({
    nodeName, loaded, loading, avatars, active, onSelect, onNew, onDelete, onReorder
}: Props) {
    const container = useRef<HTMLDivElement>(null);
    const modifiers = useMemo(() => [RestrictToElement.configure({element: () => container.current})], []);

    const onDragEnd = (event: DragEndEvent) => {
        const reorder = getSortableReorder(event, avatars, avatar => avatar.id);
        if (reorder != null) {
            onReorder(...reorder);
        }
    };

    return (
        <DragDropProvider sensors={sortableSensors} modifiers={modifiers} onDragEnd={onDragEnd}>
            <div className="avatar-selector" ref={container}>
                {loaded ?
                    <>
                        <Button variant="primary" className="create" onClick={onNew}>
                            <Icon icon={msAdd} size="5em"/>
                        </Button>
                        {avatars.map((avatar, index) =>
                            <AvatarSelectorItem
                                key={avatar.id}
                                nodeName={nodeName}
                                avatar={avatar}
                                index={index}
                                active={avatar.id === active?.id}
                                onSelect={onSelect}
                                onDelete={onDelete}
                            />
                        )}
                    </>
                :
                    loading && <Loading/>
                }
            </div>
            {createPortal(
                <DragOverlay style={{zIndex: 1080}} dropAnimation={null}>
                    {source => {
                        const avatar = avatars.find(avatar => avatar.id === source.id);
                        return avatar != null &&
                            <Avatar avatar={avatar} ownerName={nodeName} size={100} shape="design" draggable={false}/>;
                    }}
                </DragOverlay>,
                document.querySelector("#modal-root")!
            )}
        </DragDropProvider>
    );
}
