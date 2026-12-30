import { TFunction } from 'i18next';
import {
    differenceInMinutes,
    differenceInHours,
    differenceInDays,
    differenceInMonths,
    differenceInYears
} from 'date-fns';

type DistanceFormatOptions =
    | {mode: "short" | "short-ago"}
    | {mode: "long-ago", language: string};

const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();

export function tDistanceToNow(
    past: Date, t: TFunction, options: DistanceFormatOptions = {mode: "short"}
): string {
    const distance = distanceToNow(past, options.mode !== "long-ago");
    if (distance == null) {
        return t("time.now");
    }

    const {count, unit} = distance;
    if (options.mode === "long-ago") {
        let format = relativeFormats.get(options.language);
        if (format == null) {
            format = new Intl.RelativeTimeFormat(options.language);
            relativeFormats.set(options.language, format);
        }
        return format.format(-count, unit);
    }

    const time = `${count}\xa0${t(`time.${unit}.short`)}`;
    return options.mode === "short-ago" ? t("time.ago", {time}) : time;
}

function distanceToNow(past: Date, compact: boolean): {count: number, unit: Intl.RelativeTimeFormatUnit} | null {
    const now = new Date();
    const minutes = differenceInMinutes(now, past);
    if (minutes < 1) {
        return null;
    }
    if (minutes < 60) {
        return {count: minutes, unit: "minute"};
    }

    const hours = differenceInHours(now, past);
    const days = differenceInDays(now, past);
    if (days < 1 || (compact && hours < 24)) {
        return {count: hours, unit: "hour"};
    }
    if (days < (compact ? 14 : 7)) {
        return {count: days, unit: "day"};
    }

    const weeks = Math.floor(days / 7);
    const months = differenceInMonths(now, past);
    if (months < 1 || (compact && weeks < 5)) {
        return {count: weeks, unit: "week"};
    }

    const years = differenceInYears(now, past);
    return years > 0 ? {count: years, unit: "year"} : {count: months, unit: "month"};
}
