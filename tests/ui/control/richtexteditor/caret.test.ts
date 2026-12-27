import { scrollRangeIntoView, scrollTextAreaCaretIntoView } from "ui/control/richtexteditor/caret";

jest.mock("ui/hook", () => ({isTinyScreen: () => false}));

afterEach(() => {
    jest.restoreAllMocks();
});

describe("caret in a growing editor", () => {
    test("scrolls the page only when the new paragraph extends below the screen", () => {
        const scroll = jest.spyOn(window, "scrollBy").mockImplementation(() => {});
        const area = document.createElement("div");
        Object.defineProperties(area, {clientHeight: {value: 140}, scrollHeight: {value: 140}});
        area.getBoundingClientRect = () => new DOMRect(0, window.innerHeight - 100, 200, 140);
        const range = document.createRange();
        range.selectNodeContents(area);
        const caret = range.cloneRange();
        range.cloneRange = () => caret;

        caret.getBoundingClientRect = () => new DOMRect(0, window.innerHeight - 30, 0, 20);
        scrollRangeIntoView(area, range, false);
        expect(scroll).not.toHaveBeenCalled();

        caret.getBoundingClientRect = () => new DOMRect(0, window.innerHeight + 10, 0, 20);
        scrollRangeIntoView(area, range, false);
        expect(scroll).toHaveBeenCalledWith(0, 38);
        expect(area.scrollTop).toBe(0);
    });

    test("scrolls the page by the distance left after the editor reaches its scroll limit", () => {
        const scroll = jest.spyOn(window, "scrollBy").mockImplementation(() => {});
        const area = document.createElement("div");
        let scrollTop = 0;
        Object.defineProperties(area, {
            clientHeight: {value: 120},
            scrollHeight: {value: 140},
            scrollTop: {get: () => scrollTop, set: (value: number) => scrollTop = Math.min(value, 20)}
        });
        area.getBoundingClientRect = () => new DOMRect(0, window.innerHeight - 100, 200, 120);
        const range = document.createRange();
        range.selectNodeContents(area);
        const caret = range.cloneRange();
        caret.getBoundingClientRect = () => new DOMRect(0, window.innerHeight + 20, 0, 20);
        range.cloneRange = () => caret;

        scrollRangeIntoView(area, range, false);

        expect(area.scrollTop).toBe(20);
        expect(scroll).toHaveBeenCalledWith(0, 28);
    });

    test("keeps a textarea above the on-screen keyboard without scrolling past the caret", () => {
        const scroll = jest.spyOn(window, "scrollBy").mockImplementation(() => {});
        const original = window.visualViewport;
        const area = document.createElement("textarea");
        document.body.append(area);
        try {
            Object.defineProperty(window, "visualViewport", {configurable: true, value: {offsetTop: 50, height: 300}});
            Object.defineProperties(area, {clientHeight: {value: 160}, scrollHeight: {value: 160}});
            area.getBoundingClientRect = () => new DOMRect(0, 250, 200, 160);
            area.focus();
            area.value = "first\nsecond\nthird";
            area.setSelectionRange(6, 6);
            const measure = area.cloneNode(false) as HTMLTextAreaElement;
            Object.defineProperties(measure, {clientHeight: {value: 20}, scrollHeight: {value: 120}});
            jest.spyOn(area, "cloneNode").mockReturnValueOnce(measure);

            scrollTextAreaCaretIntoView(area);

            expect(scroll).toHaveBeenCalledWith(0, 28);
            expect(area.scrollTop).toBe(0);
        } finally {
            area.remove();
            Object.defineProperty(window, "visualViewport", {configurable: true, value: original});
        }
    });
});

describe("visual editor caret", () => {
    const area = document.createElement("div");
    const text = document.createTextNode("line\n\n");
    area.append(text);
    Object.defineProperties(area, {clientHeight: {value: 100}, scrollHeight: {value: 400}});
    area.getBoundingClientRect = () => new DOMRect(0, 50, 200, 100);

    beforeEach(() => {
        area.scrollTop = 100;
    });

    test("shows a new empty paragraph when the caret is on Slate's zero-width span", () => {
        const span = document.createElement("span");
        span.setAttribute("data-slate-zero-width", "n");
        span.getBoundingClientRect = () => new DOMRect(0, 160, 0, 20);
        area.append(span);
        const range = document.createRange();
        range.setStart(span, 0);

        scrollRangeIntoView(area, range, false);

        expect(area.scrollTop).toBeGreaterThanOrEqual(130);
        span.remove();
    });

    test("shows the new line when the collapsed range after a soft break has no rectangle", () => {
        const range = document.createRange();
        range.setStart(text, 5);
        const caret = range.cloneRange();
        caret.getBoundingClientRect = () => caret.collapsed ? new DOMRect() : new DOMRect(0, 150, 0, 20);
        range.cloneRange = () => caret;

        scrollRangeIntoView(area, range, false);

        expect(area.scrollTop).toBeGreaterThanOrEqual(120);
        expect(range.collapsed).toBe(true);
    });

    test("follows the moving end of a selection and leaves an already visible caret alone", () => {
        const range = document.createRange();
        range.setStart(text, 0);
        range.setEnd(text, 3);
        const clone = range.cloneRange.bind(range);
        range.cloneRange = () => {
            const caret = clone();
            caret.getBoundingClientRect = () => new DOMRect(0, caret.startOffset === 0 ? 30 : 90, 0, 20);
            return caret;
        };

        scrollRangeIntoView(area, range, false);
        expect(area.scrollTop).toBe(100);
        scrollRangeIntoView(area, range, true);
        expect(area.scrollTop).toBeLessThanOrEqual(80);
    });
});

describe("text editor caret", () => {
    const area = document.createElement("textarea");
    Object.defineProperties(area, {clientHeight: {value: 100}, scrollHeight: {value: 400}});

    beforeEach(() => {
        document.body.append(area);
        area.focus();
        area.value = "first\nsecond\nthird\n";
        area.scrollTop = 0;
    });

    afterEach(() => area.remove());

    test("reveals a trailing blank line after input but does not scroll a blurred editor", () => {
        area.blur();
        scrollTextAreaCaretIntoView(area);
        expect(area.scrollTop).toBe(0);
        area.focus();
        scrollTextAreaCaretIntoView(area);
        expect(area.scrollTop).toBeGreaterThanOrEqual(300);
    });

    test("measures only the text through the caret when inserting a line in the middle", () => {
        area.setSelectionRange(6, 6);
        const measure = area.cloneNode(false) as HTMLTextAreaElement;
        Object.defineProperties(measure, {clientHeight: {value: 20}, scrollHeight: {value: 120}});
        jest.spyOn(area, "cloneNode").mockReturnValueOnce(measure);

        scrollTextAreaCaretIntoView(area);

        expect(measure.value).toBe("first\n");
        expect(measure.isConnected).toBe(false);
        expect(area.scrollTop).toBe(20);
    });
});
