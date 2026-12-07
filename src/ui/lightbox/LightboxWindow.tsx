// Based on react-image-lightbox 5.1.4 by Chris Fritz (MIT License).

import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import * as ReactDOM from 'react-dom';
import cx from 'classnames';
import { useTranslation } from 'react-i18next';

import { useFocusTrap, useManagedTimeout } from "ui/hook";
import { msChevronLeft, msChevronRight } from "ui/material-symbols";
import { useLightbox } from "ui/lightbox/lightbox-context";
import { LightboxWindowContext } from "ui/lightbox/lightbox-window-context";
import LightboxNavButton from "ui/lightbox/LightboxNavButton";
import type { InputPointer } from "ui/lightbox/util";
import {
    ANIMATION_DURATION_MS,
    isTargetMainImage,
    MIN_ZOOM_LEVEL,
    parsePointerEvent,
    WHEEL_MOVE_X_THRESHOLD
} from "ui/lightbox/util";
import "./LightboxWindow.css";

type LightboxTriggerEvent = Event | React.SyntheticEvent;

interface Point {
    x: number;
    y: number;
}

export interface OffsetBounds {
    maxX: number;
    maxY: number;
    minX: number;
    minY: number;
}

interface PinchPointer {
    id: number;
    x: number;
    y: number;
}

export type MoveDirection = "next" | "prev";

interface Props {
    dir: "ltr" | "rtl";
    hasNext: boolean;
    hasPrev: boolean;
    isClosing: boolean;
    offsetX: number;
    offsetY: number;
    controls: React.ReactNode[];
    zIndex?: number;
    getMaxOffsets(): OffsetBounds;
    onOffsetChange(offsetX: number, offsetY: number): void;
    onAnimationRequest(): void;
    onMove(direction: MoveDirection, animate?: boolean): void;
    onClose(event?: LightboxTriggerEvent): void;
    children?: React.ReactNode;
    ref: React.RefObject<HTMLDivElement | null>;
}

const noop = (): void => {};

// Actions
const ACTION_NONE = 0;
const ACTION_MOVE = 1;
const ACTION_SWIPE = 2;
const ACTION_PINCH = 3;

// Minimal swipe distance
const MIN_SWIPE_DISTANCE = 100;
const TAP_TOLERANCE = 5;
const IGNORE_CLICK_DURATION_MS = 100;

const KEY_REPEAT_KEYUP_BONUS_MS = 40;
const KEY_REPEAT_LIMIT_MS = 180;

function exceedsTapTolerance(dx: number, dy: number): boolean {
    return Math.abs(dx) > TAP_TOLERANCE || Math.abs(dy) > TAP_TOLERANCE;
}

export default function LightboxWindow({
    dir,
    hasNext,
    hasPrev,
    isClosing,
    offsetX,
    offsetY,
    controls,
    zIndex,
    getMaxOffsets,
    onOffsetChange,
    onAnimationRequest,
    onMove,
    onClose,
    children,
    ref,
}: Props) {
    const {t} = useTranslation();
    const {animating, boxSize, dyed, zoomLevel, changeZoom, toggleDyed} = useLightbox();
    const rtl = dir === "rtl";
    const leftNeighbor = rtl ? "next" : "prev";
    const rightNeighbor = rtl ? "prev" : "next";
    const hasNeighbor = {prev: hasPrev, next: hasNext};

    const currentActionRef = useRef(ACTION_NONE);
    const pointerListRef = useRef<InputPointer[]>([]);
    const preventInnerCloseRef = useRef(false);
    const keyPressedRef = useRef(false);
    const lastKeyDownTimeRef = useRef(0);
    const lastPlaybackEventRef = useRef<KeyboardEvent | null>(null);
    const scrollXRef = useRef(0);
    const moveStartXRef = useRef(0);
    const moveStartYRef = useRef(0);
    const moveStartOffsetXRef = useRef(0);
    const moveStartOffsetYRef = useRef(0);
    const didDragRef = useRef(false);
    const swipeStartRef = useRef<Point>({x: 0, y: 0});
    const [swipeOffsetX, setSwipeOffsetX] = useState(0);
    const pinchPointerListRef = useRef<PinchPointer[] | null>(null);
    const pinchDistanceRef = useRef(0);

    const preventInnerCloseTimeout = useManagedTimeout();
    const ignoreImageClickTimeout = useManagedTimeout();
    const ignoreNavClickTimeout = useManagedTimeout();
    const resetScrollTimeout = useManagedTimeout();
    const wheelActionTimeout = useManagedTimeout();

    useFocusTrap(ref);

    const setPreventInnerClose = (): void => {
        preventInnerCloseTimeout.clear();
        preventInnerCloseRef.current = true;
        preventInnerCloseTimeout.set(() => {
            preventInnerCloseRef.current = false;
        }, 100);
    };

    const resetWheelScroll = (): void => {
        scrollXRef.current = 0;
    };

    const handleMoveStart = ({x: clientX, y: clientY}: InputPointer): void => {
        currentActionRef.current = ACTION_MOVE;
        moveStartXRef.current = clientX;
        moveStartYRef.current = clientY;
        moveStartOffsetXRef.current = offsetX;
        moveStartOffsetYRef.current = offsetY;
    };

    const handleMove = ({x: clientX, y: clientY}: InputPointer): void => {
        const newOffsetX = moveStartXRef.current - clientX + moveStartOffsetXRef.current;
        const newOffsetY = moveStartYRef.current - clientY + moveStartOffsetYRef.current;
        if (offsetX !== newOffsetX || offsetY !== newOffsetY) {
            didDragRef.current = true;
            onOffsetChange(newOffsetX, newOffsetY);
        }
    };

    const handleMoveEnd = (): void => {
        currentActionRef.current = ACTION_NONE;
        moveStartXRef.current = 0;
        moveStartYRef.current = 0;
        moveStartOffsetXRef.current = 0;
        moveStartOffsetYRef.current = 0;

        const maxOffsets = getMaxOffsets();
        const nextOffsetX = Math.max(maxOffsets.minX, Math.min(maxOffsets.maxX, offsetX));
        const nextOffsetY = Math.max(maxOffsets.minY, Math.min(maxOffsets.maxY, offsetY));
        if (nextOffsetX !== offsetX || nextOffsetY !== offsetY) {
            onOffsetChange(nextOffsetX, nextOffsetY);
            onAnimationRequest();
        }
    };

    const handleSwipeStart = (pointer: InputPointer): void => {
        currentActionRef.current = ACTION_SWIPE;
        swipeStartRef.current = pointer;
    };

    const handleSwipe = ({x, y}: InputPointer): void => {
        const dx = x - swipeStartRef.current.x;
        const dy = y - swipeStartRef.current.y;
        if (!didDragRef.current && !exceedsTapTolerance(dx, dy)) {
            return;
        }
        didDragRef.current = true;
        if (animating) {
            return;
        }
        const minX = hasNeighbor[rightNeighbor] ? -boxSize.width : 0;
        const maxX = hasNeighbor[leftNeighbor] ? boxSize.width : 0;
        setSwipeOffsetX(Math.max(minX, Math.min(maxX, dx)));
    };

    const requestMove = (direction: MoveDirection): void => {
        const animate = !keyPressedRef.current;
        keyPressedRef.current = false;
        currentActionRef.current = ACTION_NONE;
        setSwipeOffsetX(0);
        onMove(direction, animate);
    };

    const handleSwipeEnd = (event: PointerEvent | null): void => {
        if (event?.type === "pointerup") {
            const dx = event.clientX - swipeStartRef.current.x;
            const dy = event.clientY - swipeStartRef.current.y;
            didDragRef.current ||= exceedsTapTolerance(dx, dy);
            // Video.js treats a quick pointerup as a tap regardless of the distance traveled.
            if (
                didDragRef.current
                && event.target instanceof Element
                && event.target.closest(".lightbox-video-player") != null
            ) {
                event.stopPropagation();
            }
            const minDistance = Math.min(MIN_SWIPE_DISTANCE, boxSize.width / 4);
            const direction = dx < 0 ? rightNeighbor : leftNeighbor;
            if (
                !animating && dx !== 0 && hasNeighbor[direction]
                && Math.abs(dx) >= minDistance && Math.abs(dx) >= Math.abs(dy) * 1.5
            ) {
                event.preventDefault();
                requestMove(direction);
                return;
            }
        }

        currentActionRef.current = ACTION_NONE;
        setSwipeOffsetX(0);
        if (event && swipeOffsetX !== 0) {
            onAnimationRequest();
        }
    };

    const calculatePinchDistance = (pointerList = pinchPointerListRef.current ?? []): number => {
        if (pointerList.length < 2) {
            return 0;
        }

        return Math.sqrt(
            (pointerList[0].x - pointerList[1].x) ** 2
            + (pointerList[0].y - pointerList[1].y) ** 2
        );
    };

    const calculatePinchCenter = (pointerList = pinchPointerListRef.current ?? []): Point => ({
        x: (pointerList[0].x + pointerList[1].x) / 2,
        y: (pointerList[0].y + pointerList[1].y) / 2
    });

    const handlePinchStart = (pointerList: InputPointer[]): void => {
        currentActionRef.current = ACTION_PINCH;
        pinchPointerListRef.current = pointerList.map(({id, x, y}) => ({id, x, y}));
        pinchDistanceRef.current = calculatePinchDistance(pinchPointerListRef.current);
    };

    const handlePinch = (pointerList: InputPointer[]): void => {
        pinchPointerListRef.current = (pinchPointerListRef.current ?? []).map(oldPointer => {
            for (let i = 0; i < pointerList.length; i += 1) {
                if (pointerList[i].id === oldPointer.id) {
                    return {
                        id: pointerList[i].id,
                        x: pointerList[i].x,
                        y: pointerList[i].y
                    };
                }
            }

            return oldPointer;
        });

        const newDistance = calculatePinchDistance(pinchPointerListRef.current);
        const nextZoomLevel = zoomLevel + newDistance - pinchDistanceRef.current;

        pinchDistanceRef.current = newDistance;
        const {x: clientX, y: clientY} = calculatePinchCenter(pinchPointerListRef.current);
        changeZoom(nextZoomLevel, clientX, clientY, {constrainOffsets: false});
    };

    const handlePinchEnd = (): void => {
        currentActionRef.current = ACTION_NONE;
        pinchPointerListRef.current = null;
        pinchDistanceRef.current = 0;
    };

    const handleEnd = (event: PointerEvent | null): void => {
        switch (currentActionRef.current) {
            case ACTION_MOVE:
                handleMoveEnd();
                break;
            case ACTION_SWIPE:
                handleSwipeEnd(event);
                break;
            case ACTION_PINCH:
                handlePinchEnd();
                ignoreNavClickTimeout.set(noop, IGNORE_CLICK_DURATION_MS);
                break;
            default:
                break;
        }
        if (didDragRef.current) {
            ignoreNavClickTimeout.set(noop, IGNORE_CLICK_DURATION_MS);
            ignoreImageClickTimeout.set(noop, IGNORE_CLICK_DURATION_MS);
            didDragRef.current = false;
        }
    };

    const decideMoveOrSwipe = (pointer: InputPointer): void => {
        if (zoomLevel <= MIN_ZOOM_LEVEL) {
            handleSwipeStart(pointer);
        } else {
            handleMoveStart(pointer);
        }
    };

    const multiPointerStart = (event: LightboxTriggerEvent, isNavButton: boolean): void => {
        handleEnd(null);
        switch (pointerListRef.current.length) {
            case 1:
                if (isNavButton) {
                    ignoreNavClickTimeout.clear();
                } else {
                    event.preventDefault();
                }
                decideMoveOrSwipe(pointerListRef.current[0]);
                break;
            case 2:
                event.preventDefault();
                handlePinchStart(pointerListRef.current);
                break;
            default:
                break;
        }
    };

    const multiPointerMove = (event: LightboxTriggerEvent, pointerList: InputPointer[]): void => {
        switch (currentActionRef.current) {
            case ACTION_MOVE:
                event.preventDefault();
                handleMove(pointerList[0]);
                break;
            case ACTION_SWIPE:
                event.preventDefault();
                handleSwipe(pointerList[0]);
                break;
            case ACTION_PINCH:
                event.preventDefault();
                handlePinch(pointerList);
                break;
            default:
                break;
        }
    };

    const multiPointerEnd = (event: PointerEvent): void => {
        if (currentActionRef.current !== ACTION_NONE) {
            setPreventInnerClose();
            handleEnd(event);
        }
        switch (pointerListRef.current.length) {
            case 1:
                event.preventDefault();
                decideMoveOrSwipe(pointerListRef.current[0]);
                break;
            case 2:
                event.preventDefault();
                handlePinchStart(pointerListRef.current);
                break;
            default:
                break;
        }
    };

    const addPointer = (pointer: InputPointer): void => {
        pointerListRef.current = [
            ...pointerListRef.current.filter(({id}) => id !== pointer.id),
            pointer
        ];
    };

    const updatePointer = (pointer: InputPointer): boolean => {
        let found = false;

        pointerListRef.current = pointerListRef.current.map(currentPointer => {
            if (currentPointer.id !== pointer.id) {
                return currentPointer;
            }

            found = true;
            return pointer;
        });

        return found;
    };

    const removePointer = (pointer: InputPointer): void => {
        pointerListRef.current = pointerListRef.current.filter(
            ({id}) => id !== pointer.id
        );
    };

    const hasPointer = (pointer: InputPointer): boolean =>
        pointerListRef.current.some(({id}) => id === pointer.id);

    const handlePointerDown = (event: React.PointerEvent<HTMLElement>): void => {
        const isNavButton = event.currentTarget instanceof HTMLButtonElement;
        const videoSurface = event.target instanceof Element
            && event.target.matches(".lightbox-video-main :is(video, .lightbox-video-player)")
            && document.fullscreenElement?.closest(".lightbox-video-main") == null;
        if (
            event.button === 0
            && (isNavButton || isTargetMainImage(event.target) || videoSurface || pointerListRef.current.length > 0)
        ) {
            addPointer(parsePointerEvent(event));
            multiPointerStart(event, isNavButton);
        }
    };

    const handlePointerMove = useEffectEvent((event: PointerEvent): void => {
        const pointer = parsePointerEvent(event);

        // reset the gesture if mouse is moved with no buttons pressed
        if (event.pointerType === "mouse" && event.buttons === 0 && hasPointer(pointer)) {
            removePointer(pointer);
            handleEnd(event);
            return;
        }

        if (updatePointer(pointer)) {
            multiPointerMove(event, [pointer]);
        }
    });

    const handlePointerEnd = useEffectEvent((event: PointerEvent): void => {
        const pointer = parsePointerEvent(event);

        if (hasPointer(pointer)) {
            removePointer(pointer);
            multiPointerEnd(event);
        }
    });

    useEffect(() => {
        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", handlePointerEnd, true);
        window.addEventListener("pointercancel", handlePointerEnd);
        return () => {
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerEnd, true);
            window.removeEventListener("pointercancel", handlePointerEnd);
        };
    }, [handlePointerMove, handlePointerEnd]);

    const handleNavClick = (event: React.MouseEvent<HTMLButtonElement>, direction: MoveDirection): void => {
        // Keyboard activation does not dispatch a pointerdown.
        if (event.detail === 0 || !ignoreNavClickTimeout.isActive()) {
            requestMove(direction);
        }
    };

    const handleImageClick = (): void => {
        if (ignoreImageClickTimeout.isActive()) {
            return;
        }

        toggleDyed();
    };

    const handleInnerClick = (event: React.MouseEvent<HTMLDivElement>): void => {
        if (
            !preventInnerCloseRef.current
            && event.target instanceof Element
            && event.target.classList.contains("lightbox-inner")
        ) {
            onClose(event);
            return;
        }

        if (isTargetMainImage(event.target)) {
            handleImageClick();
        }
    };

    const handleKeyInput = useEffectEvent((event: KeyboardEvent): void => {
        const navigationKey = event.key === "ArrowLeft" || event.key === "ArrowRight";
        const playbackKey =
            event.key === " "
            || event.key === "Spacebar"
            || event.key === "k"
            || event.key === "j"
            || event.key === "l"
            || event.key === "f";
        const videoPlayer = ref.current?.querySelector<HTMLElement>(
            ".lightbox-video-main .lightbox-video-player"
        );

        if (!navigationKey && !playbackKey) {
            return;
        }

        if (playbackKey && lastPlaybackEventRef.current === event) {
            return;
        }

        event.stopPropagation();

        if (animating) {
            return;
        }

        if (playbackKey) {
            if (videoPlayer == null) {
                return;
            }

            event.preventDefault();
            if (event.type === "keyup" || event.repeat) {
                return;
            }

            const playbackEvent = new KeyboardEvent("keydown", {
                key: event.key,
                code: event.code,
                bubbles: true,
                cancelable: true
            });
            lastPlaybackEventRef.current = playbackEvent;
            videoPlayer.dispatchEvent(playbackEvent);
            return;
        }

        if (event.type === "keyup") {
            lastKeyDownTimeRef.current -= KEY_REPEAT_KEYUP_BONUS_MS;
            return;
        }

        const currentTime = Date.now();
        if (currentTime - lastKeyDownTimeRef.current < KEY_REPEAT_LIMIT_MS) {
            return;
        }
        lastKeyDownTimeRef.current = currentTime;

        const direction = event.key === "ArrowLeft" ? leftNeighbor : rightNeighbor;
        if (hasNeighbor[direction]) {
            event.preventDefault();
            keyPressedRef.current = true;
            requestMove(direction);
        }
    });

    useEffect(() => {
        window.addEventListener("keydown", handleKeyInput, true);
        window.addEventListener("keyup", handleKeyInput, true);
        return () => {
            window.removeEventListener("keydown", handleKeyInput, true);
            window.removeEventListener("keyup", handleKeyInput, true);
        };
    }, [handleKeyInput]);

    const handleWheel = (event: React.WheelEvent<HTMLDivElement>): void => {
        event.stopPropagation();

        const xThreshold = WHEEL_MOVE_X_THRESHOLD;
        let actionDelay = 0;
        const imageMoveDelay = 500;

        resetScrollTimeout.clear();
        resetScrollTimeout.set(() => {
            resetWheelScroll();
        }, 300);

        if (wheelActionTimeout.isActive() || animating) {
            return;
        }

        if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) {
            scrollXRef.current += event.deltaX;

            const bigLeapX = xThreshold / 2;
            if ((scrollXRef.current >= xThreshold || event.deltaX >= bigLeapX) && hasNeighbor[rightNeighbor]) {
                requestMove(rightNeighbor);
                actionDelay = imageMoveDelay;
                resetWheelScroll();
            } else if ((scrollXRef.current <= -1 * xThreshold || event.deltaX <= -1 * bigLeapX) && hasNeighbor[leftNeighbor]) {
                requestMove(leftNeighbor);
                actionDelay = imageMoveDelay;
                resetWheelScroll();
            }
        }

        if (actionDelay !== 0) {
            wheelActionTimeout.set(noop, actionDelay);
        }
    };

    return ReactDOM.createPortal(
        <LightboxWindowContext.Provider value={{dir, swipeOffsetX, resetWheelScroll}}>
            <div
                role="dialog"
                dir={dir}
                aria-modal="true"
                aria-label={t("lightbox")}
                className={cx("lightbox-outer", "lightbox-outer-animating", {
                    "lightbox-outer-closing": isClosing,
                    "transparent": dyed
                })}
                style={{
                    zIndex: zIndex ?? 1000,
                    transition: `opacity ${ANIMATION_DURATION_MS}ms`,
                    animationDuration: `${ANIMATION_DURATION_MS}ms`,
                    animationDirection: isClosing ? "normal" : "reverse"
                }}
                ref={ref}
                onWheel={handleWheel}
                tabIndex={-1}
            >
                <div className="lightbox-inner" onClick={handleInnerClick} onPointerDown={handlePointerDown}>
                    {children}
                </div>

                {hasPrev &&
                    <LightboxNavButton
                        className="lightbox-nav-button-prev"
                        key="prev"
                        title={t("previous-image")}
                        icon={rtl ? msChevronRight : msChevronLeft}
                        onClick={event => handleNavClick(event, "prev")}
                        onPointerDown={handlePointerDown}
                    />
                }

                {hasNext &&
                    <LightboxNavButton
                        className="lightbox-nav-button-next"
                        key="next"
                        title={t("next-image")}
                        icon={rtl ? msChevronLeft : msChevronRight}
                        onClick={event => handleNavClick(event, "next")}
                        onPointerDown={handlePointerDown}
                    />
                }

                {controls}
            </div>
        </LightboxWindowContext.Provider>,
        document.getElementById("modal-root")!
    );
}
