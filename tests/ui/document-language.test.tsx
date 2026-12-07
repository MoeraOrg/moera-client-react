import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';

import i18n from "i18n";
import { setDocumentLanguage, useDocumentLanguage } from "ui/document-language";

jest.mock("title-case", () => ({titleCase: (text: string) => text}));
jest.mock("../../src/bootstrap.scss?ltr", () => "/static/css/bootstrap-ltr.css", {virtual: true});
jest.mock("../../src/bootstrap.scss?rtl", () => "/static/css/bootstrap-rtl.css", {virtual: true});

function DocumentLanguage() {
    useDocumentLanguage();
    return null;
}

const getStylesheets = () => Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));

test("uses the matching Bootstrap stylesheet at startup and when the i18n language changes", async () => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    const root = createRoot(document.createElement("div"));
    const appStyles = document.createElement("style");
    document.head.append(appStyles);

    try {
        await i18n.changeLanguage("he");
        const startupReady = setDocumentLanguage();
        const mount = jest.fn();
        void startupReady.then(mount);

        const [ltr, rtl] = getStylesheets();
        expect(ltr.getAttribute("href")).toBe("/static/css/bootstrap-ltr.css");
        expect(rtl.getAttribute("href")).toBe("/static/css/bootstrap-rtl.css");
        expect(ltr.nextElementSibling).toBe(rtl);
        expect(rtl.nextElementSibling).toBe(appStyles);

        const expectLanguage = (language: string, direction: "ltr" | "rtl") => {
            const stylesheets = getStylesheets();
            expect(stylesheets).toHaveLength(2);
            expect(stylesheets[0]).toBe(ltr);
            expect(stylesheets[1]).toBe(rtl);
            expect(ltr.media).toBe(direction === "ltr" ? "all" : "not all");
            expect(rtl.media).toBe(direction === "rtl" ? "all" : "not all");
            expect(document.documentElement.lang).toBe(language);
            expect(document.documentElement.dir).toBe(direction);
        };

        expectLanguage("he", "rtl");
        await Promise.resolve();
        expect(mount).not.toHaveBeenCalled();
        rtl.dispatchEvent(new Event("load"));
        await startupReady;
        expect(mount).toHaveBeenCalledTimes(1);

        await act(async () => root.render(<StrictMode><DocumentLanguage/></StrictMode>));

        await act(async () => { await i18n.changeLanguage("en"); });
        expectLanguage("he", "rtl");

        await act(async () => { await i18n.changeLanguage("he"); });
        await act(async () => { ltr.dispatchEvent(new Event("load")); });
        expectLanguage("he", "rtl");

        for (const [language, direction] of [["en", "ltr"], ["ru", "ltr"], ["he", "rtl"]] as const) {
            await act(async () => { await i18n.changeLanguage(language); });
            expectLanguage(language, direction);
        }
    } finally {
        act(() => root.unmount());
        appStyles.remove();
        getStylesheets().forEach(stylesheet => stylesheet.remove());
        Reflect.deleteProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT");
    }
});

test("allows startup to continue after a Bootstrap load error and falls back to the other stylesheet", async () => {
    let selectLanguage!: typeof setDocumentLanguage;
    jest.isolateModules(() => {
        selectLanguage = jest.requireActual<typeof import("ui/document-language")>(
            "ui/document-language"
        ).setDocumentLanguage;
    });

    try {
        const startupReady = selectLanguage("he");
        const [ltr, rtl] = getStylesheets();
        rtl.dispatchEvent(new Event("error"));
        await startupReady;

        expect(document.documentElement.lang).toBe("he");
        expect(document.documentElement.dir).toBe("rtl");
        expect(ltr.media).toBe("all");
        expect(rtl.media).toBe("not all");
    } finally {
        getStylesheets().forEach(stylesheet => stylesheet.remove());
    }
});
