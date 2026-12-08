import { useRef, useState } from 'react';
import * as ReactDOM from 'react-dom';
import { useDrag } from '@use-gesture/react';
import cx from 'classnames';

import { Icon, msMenu } from "ui/material-symbols";
import { useOverlay } from "ui/overlays/overlays";
import { CloseButton } from "ui/control";
import { ParentContext } from "ui/hook";
import SandwichMenu from "ui/mainmenu/sandwich/SandwichMenu";
import "./Sandwich.css";

const EDGE_HOTZONE = 120;
const GESTURE_TIMEOUT = 3000;
const GESTURE_DISTANCE = 50;
const BACKDROP_OPACITY = 0.5;

export default function Sandwich() {
    const [open, setOpen] = useState<boolean>(false);
    const [dragOffset, setDragOffset] = useState<number | null>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const offcanvasRef = useRef<HTMLDivElement>(null);

    const onClick = () => setOpen(open => !open);

    const onClose = () => {
        setDragOffset(null);
        setOpen(false);
    };

    const [zIndex, overlayId] = useOverlay(offcanvasRef, {visible: open, onClose});

    useDrag(
        ({last, movement: [mx], initial: [ix], cancel, canceled, tap, touches, elapsedTime, type, event, memo}) => {
            if (
                tap || canceled || type === "touchcancel" || type === "pointercancel" || type === "lostpointercapture"
            ) {
                setDragOffset(null);
                return;
            }
            const rtl = document.documentElement.dir === "rtl";
            const distanceFromStart = rtl ? window.innerWidth - ix : ix;
            if (
                (!open && (distanceFromStart > EDGE_HOTZONE || !window.overlays.isEmpty()))
                || elapsedTime > GESTURE_TIMEOUT
                || touches > 1
            ) {
                setDragOffset(null);
                cancel();
                return;
            }
            const moveTowardEnd = rtl ? -mx : mx;
            if (last) {
                setDragOffset(null);
                if (open ? moveTowardEnd <= -GESTURE_DISTANCE : moveTowardEnd >= GESTURE_DISTANCE) {
                    setOpen(!open);
                }
                return;
            }
            if (type === "touchmove" && event.cancelable) {
                event.preventDefault();
            }

            // Keep the starting position even if the finger catches the panel mid-transition.
            const bounds: DOMRect = memo ?? panelRef.current!.getBoundingClientRect();
            if (bounds.width > 0) {
                const hiddenWidth = rtl ? bounds.right - window.innerWidth : -bounds.left;
                const hiddenFraction = Math.max(0, Math.min(1, (hiddenWidth - moveTowardEnd) / bounds.width));
                setDragOffset(rtl ? hiddenFraction : -hiddenFraction);
            }
            return bounds;
        },
        {
            axis: "x",
            eventOptions: {
                capture: true,
                passive: false
            },
            filterTaps: true,
            pointer: {
                keys: false,
                touch: true
            },
            target: document.body
        }
    );

    const dragging = dragOffset != null;
    const transform = dragging ? `translateX(${dragOffset * 100}%)` : undefined;
    const opacity = dragging ? (1 - Math.abs(dragOffset)) * BACKDROP_OPACITY : undefined;
    return (
        <>
            <button id="sandwich" onClick={onClick}>
                <Icon icon={msMenu} size={24}/>
            </button>
            {ReactDOM.createPortal(
                <ParentContext.Provider value={{hide: onClose, overlayId}}>
                    <div
                        ref={panelRef}
                        className={cx("offcanvas", "offcanvas-start", {show: open, dragging})}
                        tabIndex={-1}
                        inert={!open}
                        style={{zIndex: zIndex?.widget, transform}}
                    >
                        <div className="offcanvas-header">
                            <CloseButton onClick={onClose}/>
                        </div>
                        <SandwichMenu ref={offcanvasRef}/>
                    </div>
                    <div
                        className={cx("offcanvas-backdrop", "fade", {show: open, dragging})}
                        style={{zIndex: zIndex?.shadow, opacity}}
                    />
                </ParentContext.Provider>,
                document.getElementById("modal-root")!
            )}
        </>
    );
}
