import { getPageHeaderHeight } from "util/ui";

interface EditorViewport {
    scroller: HTMLElement | Window;
    top: number;
    bottom: number;
}

function getEditorViewport(area: HTMLElement): EditorViewport {
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? window.innerHeight);
    const container = area.closest<HTMLElement>(".modal-children, .settings-sheet");
    if (container != null) {
        const start = container.getBoundingClientRect().top + container.clientTop;
        return {
            scroller: container,
            top: Math.max(top, start),
            bottom: Math.min(bottom, start + container.clientHeight)
        };
    }

    const back = document.querySelector(".mobile-back.sticky");
    const footer = document.querySelector("#bottom-menu:not(.invisible)");
    return {
        scroller: window,
        top: Math.max(top, getPageHeaderHeight(), back?.getBoundingClientRect().bottom ?? 0),
        bottom: Math.min(bottom, footer?.getBoundingClientRect().top ?? bottom)
    };
}

function scrollDelta(top: number, bottom: number, min: number, max: number, margin: number): number {
    if (top < min) {
        return top - min - margin;
    }
    return bottom > max ? bottom - max + margin : 0;
}

function scrollCaretIntoView(
    area: HTMLElement, viewport: EditorViewport, top: number, bottom: number, margin = 0
): void {
    const previous = area.scrollTop;
    const delta = scrollDelta(top, bottom, 0, area.clientHeight, margin);
    if (delta !== 0) {
        area.scrollTop += delta;
    }

    // Convert to screen coordinates using the actual (possibly clamped) editor scroll.
    const origin = area.getBoundingClientRect().top + area.clientTop - (area.scrollTop - previous);
    const outerDelta = scrollDelta(origin + top, origin + bottom, viewport.top, viewport.bottom, 8);
    if (outerDelta !== 0) {
        viewport.scroller.scrollBy(0, outerDelta);
    }
}

export function scrollRangeIntoView(area: HTMLElement, range: Range, backward: boolean): void {
    const caret = range.cloneRange();
    caret.collapse(backward);
    const {startContainer: node, startOffset: offset} = caret;
    // After a soft break the collapsed range can have no rectangle or belong to the preceding line.
    if (node instanceof Text && offset < node.length && (node.data[offset - 1] === "\n" || node.data[offset] === "\n")) {
        caret.setEnd(node, offset + 1);
    }
    const rect = node instanceof HTMLElement && node.hasAttribute("data-slate-zero-width")
        ? node.getBoundingClientRect()
        : caret.getBoundingClientRect();
    if (rect.height > 0) {
        const top = area.getBoundingClientRect().top + area.clientTop;
        scrollCaretIntoView(area, getEditorViewport(area), rect.top - top, rect.bottom - top, 8);
    }
}

export function scrollTextAreaCaretIntoView(area: HTMLTextAreaElement): void {
    if (area.ownerDocument.activeElement !== area) {
        return;
    }

    const viewport = getEditorViewport(area);
    const rect = area.getBoundingClientRect();
    const offset = area.selectionDirection === "backward" ? area.selectionStart : area.selectionEnd;
    if (rect.top >= viewport.top && rect.bottom <= viewport.bottom) {
        if (area.scrollHeight <= area.clientHeight) {
            return;
        }
        if (offset === area.value.length) {
            area.scrollTop = area.scrollHeight;
            return;
        }
    }

    // A textarea exposes no DOM range for its caret. Measure the text up to it with the same wrapping.
    const measure = area.cloneNode(false) as HTMLTextAreaElement;
    measure.removeAttribute("id");
    measure.removeAttribute("name");
    measure.removeAttribute("placeholder");
    measure.rows = 1;
    Object.assign(measure.style, {
        position: "fixed", visibility: "hidden", width: getComputedStyle(area).width, height: "auto", minHeight: "0"
    });
    measure.value = area.value.slice(0, offset);
    area.after(measure);
    // Read the single row height first so Firefox lays out the text before reporting scrollHeight.
    const rowHeight = measure.clientHeight;
    const bottom = measure.scrollHeight - area.scrollTop;
    measure.remove();

    scrollCaretIntoView(area, viewport, bottom - rowHeight, bottom);
}
