import i18n from "i18n";
import { tDistanceToNow } from "i18n/time";

jest.mock("title-case", () => ({titleCase: (text: string) => text}));

beforeEach(() => {
    jest.useFakeTimers({now: new Date("2026-06-15T12:00:00")});
});

afterEach(() => {
    jest.useRealTimers();
});

const dates = [
    "2026-06-15T11:57:00", "2026-06-15T09:00:00", "2026-06-12T12:00:00",
    "2026-05-25T12:00:00", "2026-03-15T12:00:00", "2023-06-15T12:00:00"
].map(value => new Date(value));

test.each([
    ["en", ["min", "hr", "d", "wk", "mo", "yr"], "3\xa0d\xa0ago", "3 days ago"],
    ["he", ["דק׳", "שע׳", "י׳", "שב׳", "חוד׳", "שנ׳"], "לפני\xa03\xa0י׳", "לפני 3 ימים"],
    ["pl", ["min", "godz", "d", "tydz", "mies", "r"], "3\xa0d\xa0temu", "3 dni temu"],
    ["ru", ["мин", "ч", "дн", "нед", "мес", "г"], "3\xa0дн\xa0назад", "3 дня назад"],
    ["uk", ["хв", "год", "дн", "тиж", "міс", "р"], "3\xa0дн\xa0тому", "3 дні тому"]
] as const)("preserves compact units, spacing and relative word order in %s", (language, units, shortAgo, longAgo) => {
    const t = i18n.getFixedT(language);
    expect(dates.map(date => tDistanceToNow(date, t))).toEqual(units.map(unit => `3\xa0${unit}`));
    expect(tDistanceToNow(dates[2], t, {mode: "short-ago"})).toBe(shortAgo);
    expect(tDistanceToNow(dates[2], t, {mode: "long-ago", language})).toBe(longAgo);
});

test.each(["2026-06-15T11:59:01", "2026-06-15T12:00:00", "2026-06-15T12:01:00"])(
    "uses just now without a relative suffix at %s", value => {
        const t = i18n.getFixedT("ru");
        const date = new Date(value);
        expect(tDistanceToNow(date, t)).toBe("сейчас");
        expect(tDistanceToNow(date, t, {mode: "short-ago"})).toBe("сейчас");
        expect(tDistanceToNow(date, t, {mode: "long-ago", language: "ru"})).toBe("сейчас");
    }
);

test.each([
    ["2026-06-15T11:59:00", "1\xa0min", "1 minute ago"],
    ["2026-06-08T12:00:00", "7\xa0d", "1 week ago"],
    ["2026-06-01T12:00:00", "2\xa0wk", "2 weeks ago"],
    ["2026-05-15T12:00:00", "4\xa0wk", "1 month ago"],
    ["2026-05-11T12:00:00", "1\xa0mo", "1 month ago"]
])("preserves the unit boundaries at %s", (value, short, longAgo) => {
    const t = i18n.getFixedT("en");
    const date = new Date(value);
    expect(tDistanceToNow(date, t)).toBe(short);
    expect(tDistanceToNow(date, t, {mode: "short-ago"})).toBe(`${short}\xa0ago`);
    expect(tDistanceToNow(date, t, {mode: "long-ago", language: "en"})).toBe(longAgo);
});

test("uses hours until the next local noon even when the clock goes back", () => {
    const date = new Date("2026-10-24T12:00:00");
    jest.setSystemTime(new Date("2026-10-25T11:00:00"));
    const hours = (Date.now() - date.getTime()) / 3_600_000;
    const t = i18n.getFixedT("en");
    expect(tDistanceToNow(date, t)).toBe(`${hours}\xa0hr`);
    expect(tDistanceToNow(date, t, {mode: "long-ago", language: "en"})).toBe(`${hours} hours ago`);
});

test("keeps months until a full year has elapsed since leap day", () => {
    const date = new Date("2024-02-29T12:00:00");
    jest.setSystemTime(new Date("2025-02-28T12:00:00"));
    const t = i18n.getFixedT("en");
    expect(tDistanceToNow(date, t)).toBe("12\xa0mo");
    expect(tDistanceToNow(date, t, {mode: "long-ago", language: "en"})).toBe("12 months ago");
});
