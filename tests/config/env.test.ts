/** @jest-environment node */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, jest, test } from '@jest/globals';

test.each([
    ["development", "local"],
    ["test", "mode"]
] as const)("loads .env files in %s with the expected precedence and literal values", (mode, expected) => {
    const directory = mkdtempSync(join(tmpdir(), "moera-env-"));
    const dotenv = join(directory, ".env");
    try {
        writeFileSync(dotenv + "." + mode + ".local", "REACT_APP_HOST=example.org\n");
        writeFileSync(dotenv + ".local", "REACT_APP_SOURCE=local\n");
        writeFileSync(dotenv + "." + mode, "REACT_APP_HOST=other.org\nREACT_APP_SOURCE=mode\n");
        writeFileSync(dotenv, [
            "REACT_APP_SOURCE=base",
            "REACT_APP_PATH=default",
            "REACT_APP_EMPTY=default",
            "REACT_APP_LITERAL=$REACT_APP_HOST"
        ].join("\n"));
        jest.replaceProperty(process, "env", {
            NODE_ENV: mode, PUBLIC_URL: "", REACT_APP_PATH: "posts", REACT_APP_EMPTY: ""
        });
        jest.doMock("../../config/paths", () => ({dotenv}));

        jest.isolateModules(() => {
            const getClientEnvironment = jest.requireActual<typeof import("../../config/env")>("../../config/env");
            expect(getClientEnvironment("/").raw).toMatchObject({
                REACT_APP_HOST: "example.org",
                REACT_APP_SOURCE: expected,
                REACT_APP_PATH: "posts",
                REACT_APP_EMPTY: "",
                REACT_APP_LITERAL: "$REACT_APP_HOST"
            });
        });
    } finally {
        jest.dontMock("../../config/paths");
        jest.restoreAllMocks();
        rmSync(directory, {recursive: true});
    }
});
