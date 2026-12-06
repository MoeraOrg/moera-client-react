import React from 'react';
import cx from 'classnames';
import { shapeIntersection } from '@dnd-kit/collision';
import { SortableKeyboardPlugin } from '@dnd-kit/dom/sortable';
import { useSortable } from '@dnd-kit/react/sortable';

import { FundraiserInfo } from "api";
import { Icon, msEdit } from "ui/material-symbols";

interface Props {
    index: number;
    fundraiser: FundraiserInfo;
    onClick: React.MouseEventHandler;
}

// Dropping a button swaps two positions without shifting the buttons in between.
const sortablePlugins = [SortableKeyboardPlugin];

export default function FundraiserButton({index, fundraiser, onClick}: Props) {
    const {ref, isDragSource} = useSortable({
        id: index, index, plugins: sortablePlugins, collisionDetector: shapeIntersection
    });

    return (
        <button type="button" className={cx("btn", "btn-tool", "fundraiser", {dragged: isDragSource})}
                onClick={onClick} ref={ref}>
            <span className="me-2">{fundraiser.title}</span>
            <Icon icon={msEdit} size={14}/>
        </button>
    );
}
