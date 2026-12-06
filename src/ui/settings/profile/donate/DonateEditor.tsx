import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import * as immutable from 'object-path-immutable';
import { DragDropProvider, DragEndEvent, DragOverlay } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/react/sortable';
import { useTranslation } from 'react-i18next';

import { FundraiserInfo } from "api";
import { Button } from "ui/control";
import { sortableSensors } from "ui/control/sortable";
import { Icon, msPaid } from "ui/material-symbols";
import FundraiserButton from "ui/settings/profile/donate/FundraiserButton";
import FundraiserDialog from "ui/settings/profile/donate/FundraiserDialog";
import "./DonateEditor.css";

interface Props {
    value: FundraiserInfo[];
    setValue: (value: FundraiserInfo[]) => void;
}

export default function DonateEditor({value, setValue}: Props) {
    const [showDialog, setShowDialog] = useState<boolean>(false);
    const [selected, setSelected] = useState<number | null>(null);
    const {t} = useTranslation();

    const onClick = (index: number | null) => (e: React.MouseEvent) => {
        setSelected(index);
        setShowDialog(true);
        e.preventDefault();
    }

    const onSubmitDialog = (fundraiser: FundraiserInfo) => {
        if (selected != null) {
            setValue(immutable.set(value, [selected], fundraiser));
        } else {
            setValue([...value, fundraiser]);
        }
        setShowDialog(false);
    }

    const onCancelDialog = () => {
        setShowDialog(false);
    }

    const onDelete = () => {
        if (selected != null) {
            setValue(immutable.del(value, [selected]));
        }
        setShowDialog(false);
    }

    const onDragEnd = ({canceled, operation: {source, target}}: DragEndEvent) => {
        if (canceled || !isSortable(source) || !isSortable(target)) {
            return;
        }

        const from = source.index;
        const to = target.index;
        if (from !== to && value[from] != null && value[to] != null) {
            const newValue = [...value];
            newValue[from] = value[to];
            newValue[to] = value[from];
            setValue(newValue);
        }
    };

    return (
        <div className="donate-editor">
            <DragDropProvider sensors={sortableSensors} onDragEnd={onDragEnd}>
                {value.map((fundraiser, index) =>
                    <FundraiserButton key={index} index={index} fundraiser={fundraiser} onClick={onClick(index)}/>
                )}
                {createPortal(
                    <DragOverlay style={{zIndex: 1080}} dropAnimation={null}>
                        {source => {
                            const fundraiser = typeof source.id === "number" ? value[source.id] : undefined;
                            return fundraiser != null &&
                                <span className="btn btn-tool fundraiser-overlay">{fundraiser.title}</span>;
                        }}
                    </DragOverlay>,
                    document.querySelector("#modal-root")!
                )}
            </DragDropProvider>
            <Button variant="primary" className="new-fundraiser" onClick={onClick(null)}>
                <Icon className="icon" icon={msPaid} size={16}/>
                {t("add-donation-button")}
            </Button>
            {showDialog &&
                <FundraiserDialog fundraiser={selected != null ? value[selected] : null} onSubmit={onSubmitDialog}
                                  onCancel={onCancelDialog} onDelete={onDelete}/>
            }
        </div>
    );
}
