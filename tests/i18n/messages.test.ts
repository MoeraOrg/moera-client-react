import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@jest/globals';
import { IntlMessageFormat } from 'intl-messageformat';

const localesDir = join(__dirname, "../../src/i18n/locales");
const languages = readdirSync(localesDir, {withFileTypes: true})
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);

test.each(languages)("validates ICU messages in %s", language => {
    const messages = JSON.parse(readFileSync(join(localesDir, language, "message.json"), "utf8"));
    const errors: string[] = [];

    function validate(value: unknown, key: string): void {
        if (typeof value === "string") {
            try {
                // Match i18next-icu, which leaves markup to react-i18next.
                new IntlMessageFormat(value, language, undefined, {ignoreTag: true});
            } catch (error) {
                errors.push(`${key}: ${error}`);
            }
        } else if (value != null && typeof value === "object") {
            for (const [name, child] of Object.entries(value)) {
                validate(child, key ? `${key}.${name}` : name);
            }
        }
    }

    validate(messages, "");
    expect(errors).toEqual([]);
});
