import { readFileSync } from 'node:fs';

import { disableBodyScroll, enableBodyScroll } from "ui/browser";

jest.mock("api", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("ui/hook", () => ({}));

test("overlays lock the viewport and keep the feed body out of its own scroll container", () => {
    const style = document.createElement("style");
    style.textContent = readFileSync(require.resolve("ui/App.css"), "utf8");
    document.head.append(style);
    try {
        disableBodyScroll();
        expect(getComputedStyle(document.documentElement).overflow).toBe("hidden");
        expect(getComputedStyle(document.body).overflow).not.toBe("hidden");

        enableBodyScroll();
        expect(getComputedStyle(document.documentElement).overflow).not.toBe("hidden");
    } finally {
        enableBodyScroll();
        style.remove();
    }
});
