import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';

import i18n from "i18n";
import bootstrapLtrUrl from "../bootstrap.scss?ltr";
import bootstrapRtlUrl from "../bootstrap.scss?rtl";

function createStylesheet(href: string) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;

    let loaded: boolean | undefined;
    const ready = new Promise<boolean>(resolve => {
        const settle = (event: Event) => {
            link.removeEventListener("load", settle);
            link.removeEventListener("error", settle);
            loaded = event.type === "load";
            resolve(loaded);
        };
        link.addEventListener("load", settle);
        link.addEventListener("error", settle);
    });

    return {link, ready, get loaded() { return loaded; }};
}

const bootstrapStylesheets = {
    ltr: createStylesheet(bootstrapLtrUrl),
    rtl: createStylesheet(bootstrapRtlUrl)
};

type Direction = keyof typeof bootstrapStylesheets;

const oppositeDirection = (direction: Direction): Direction => direction === "ltr" ? "rtl" : "ltr";

let latestLanguageRequest = 0;

function applyDocumentLanguage(language: string, direction: Direction, activeStylesheet = direction): void {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    bootstrapStylesheets[oppositeDirection(activeStylesheet)].link.media = "not all";
    bootstrapStylesheets[activeStylesheet].link.media = "all";
}

export async function setDocumentLanguage(language = i18n.resolvedLanguage ?? i18n.language): Promise<void> {
    const request = ++latestLanguageRequest;
    const direction = i18n.dir(language);
    const stylesheet = bootstrapStylesheets[direction];

    if (!bootstrapStylesheets.ltr.link.isConnected) {
        applyDocumentLanguage(language, direction);
        // Bootstrap's base styles precede the application and third-party styles.
        document.head.prepend(bootstrapStylesheets.ltr.link, bootstrapStylesheets.rtl.link);
    }

    const loaded = stylesheet.loaded ?? await stylesheet.ready;
    if (request === latestLanguageRequest) {
        applyDocumentLanguage(language, direction, loaded ? direction : oppositeDirection(direction));
    }
}

export function useDocumentLanguage(): void {
    const {i18n} = useTranslation();
    const language = i18n.resolvedLanguage ?? i18n.language;

    useLayoutEffect(() => {
        void setDocumentLanguage(language);
    }, [language]);
}
