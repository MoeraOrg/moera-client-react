/** @jest-environment node */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, jest, test } from '@jest/globals';

import devServer from "../../config/dev-server";

test("dev server uses local overrides and gives the shell precedence over .env files", () => {
    const directory = mkdtempSync(join(tmpdir(), "moera-env-"));
    const dotenv = join(directory, ".env");
    try {
        writeFileSync(dotenv, "PORT=3001\nHTTPS=true\n");
        writeFileSync(dotenv + ".development", "HOST=other.org\nBROWSER=none\n");
        writeFileSync(dotenv + ".local", "HOST=local.example.org\nBROWSER=default\n");
        writeFileSync(dotenv + ".development.local", "HOST=example.org\n");
        jest.replaceProperty(process, "env", {PORT: "3002", HTTPS: ""});

        expect(devServer(directory)).toMatchObject({
            host: "example.org",
            port: 3002,
            open: true,
            server: {type: "http"}
        });
    } finally {
        jest.restoreAllMocks();
        rmSync(directory, {recursive: true});
    }
});
