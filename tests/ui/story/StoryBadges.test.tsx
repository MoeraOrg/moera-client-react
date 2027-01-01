import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Provider } from 'react-redux';
import { createStore } from 'redux';

import i18n from "i18n";
import StoryBadges from "ui/story/StoryBadges";

jest.mock("title-case", () => ({titleCase: (text: string) => text}));
jest.mock("ui/navigation/Jump", () => ({className, href, children}: ComponentProps<"a">) =>
    <a className={className} href={href}>{children}</a>
);

const store = createStore(() => ({pulse: {pulse: 0}}));
const savedAt = new Date("2026-03-15T12:00:00").getTime() / 1000;

afterEach(() => {
    jest.useRealTimers();
});

test.each([undefined, null])("omits the badge line when readLater is %p", readLater => {
    expect(renderToStaticMarkup(<StoryBadges readLater={readLater}/>)).toBe("");
});

test.each([undefined, null])("shows the final reminder without a link for moment %p", async moment => {
    await i18n.changeLanguage("ru");
    jest.useFakeTimers({now: new Date("2026-06-15T12:00:00")});
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(
        <Provider store={store}><StoryBadges readLater={{savedAt, moment}}/></Provider>
    );

    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector(".read-later")?.textContent).toContain(
        "Вы отложили этот пост 3 месяца назад, чтобы прочесть его позже. "
        + "Пост удалён из списка, это последнее напоминание"
    );
});

test.each([
    ["ru", "2026-06-15T12:00:00", "Вы отложили этот пост 3 месяца назад, чтобы прочесть его позже"],
    ["ru", "2026-03-15T13:10:00", "Вы отложили этот пост 1 час назад, чтобы прочесть его позже"],
    ["he", "2026-03-18T12:00:00", "לפני 3 ימים שמרת את הפוסט הזה לקריאה מאוחרת"],
    ["pl", "2026-06-15T12:00:00", "3 miesiące temu ten post trafił na Twoją listę „Do przeczytania”"]
])("renders a reminder alongside other badges in %s at %s", async (language, now, expected) => {
    await i18n.changeLanguage(language);
    jest.useFakeTimers({now: new Date(now)});
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(
        <Provider store={store}>
            <StoryBadges pinned recommended readLater={{savedAt, moment: 123}}/>
        </Provider>
    );

    expect(container.querySelectorAll(".badge")).toHaveLength(3);
    const badge = container.querySelector(".read-later");
    expect(badge?.getAttribute("href")).toBe("/read-later?before=123");
    badge?.querySelector("svg")?.remove(); // The Jest SVG stub includes the asset filename as text.
    expect(badge?.textContent?.trim()).toBe(expected);
});
