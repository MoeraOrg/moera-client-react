import React from 'react';
import cx from 'classnames';

import { Icon, MaterialSymbol } from "ui/material-symbols";
import "./LabelButton.css";

interface Props {
    icon: MaterialSymbol;
    iconDirectional?: boolean;
    className?: string;
    title: string;
    onClick?: () => void;
}

export const LabelButton = ({icon, iconDirectional, className, title, onClick}: Props) => (
    <button type="button" className={cx("form-label-button", className)} title={title} onClick={onClick}>
        <Icon icon={icon} size="16" directional={iconDirectional}/>
    </button>
);
