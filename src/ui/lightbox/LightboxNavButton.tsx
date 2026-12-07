import React from 'react';
import cx from 'classnames';

import { Icon, MaterialSymbol } from "ui/material-symbols";
import { useLightbox } from "ui/lightbox/lightbox-context";
import "./LightboxNavButton.css";

interface Props {
    title: string;
    icon: MaterialSymbol;
    className?: string;
    onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
    onPointerDown?: (event: React.PointerEvent<HTMLButtonElement>) => void;
}

const LightboxNavButton = ({title, icon, className, onClick, onPointerDown}: Props) => {
    const {animating} = useLightbox();

    return (
        <button
            type="button"
            aria-label={title}
            title={title}
            className={cx("lightbox-nav-buttons", className)}
            onClick={onClick}
            onPointerDown={onPointerDown}
            disabled={animating}
        >
            <Icon icon={icon} size={40}/>
        </button>
    );
};

export default LightboxNavButton;
