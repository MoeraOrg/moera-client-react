/** @jest-environment node */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, jest, test } from '@jest/globals';

import createDevServerConfig from "../../config/dev-server";

afterEach(() => {
    jest.restoreAllMocks();
});

test.each(["http", "https"])("uses empty %s server options without custom certificate files", type => {
    jest.replaceProperty(process, "env", {
        ...process.env,
        HTTPS: String(type === "https"),
        SSL_CRT_FILE: "",
        SSL_KEY_FILE: ""
    });

    expect(createDevServerConfig().server).toEqual({type, options: {}});
});

test("uses the certificates and port passed by the HTTPS launcher", () => {
    jest.replaceProperty(process, "env", {
        HTTPS: "true",
        SSL_CRT_FILE: ".ssl/localhost.pem",
        SSL_KEY_FILE: ".ssl/localhost-key.pem",
        PORT: "3443",
        BROWSER: "none"
    });

    expect(createDevServerConfig()).toMatchObject({
        port: 3443,
        open: false,
        server: {
            type: "https",
            options: {cert: ".ssl/localhost.pem", key: ".ssl/localhost-key.pem"}
        }
    });
});

test("dev server uses local overrides and gives the shell precedence over .env files", () => {
    const directory = mkdtempSync(join(tmpdir(), "moera-env-"));
    const dotenv = join(directory, ".env");
    try {
        writeFileSync(dotenv, "PORT=3001\nHTTPS=true\n");
        writeFileSync(dotenv + ".development", "HOST=other.org\nBROWSER=none\n");
        writeFileSync(dotenv + ".local", "HOST=local.example.org\nBROWSER=default\n");
        writeFileSync(dotenv + ".development.local", "HOST=example.org\n");
        jest.replaceProperty(process, "env", {PORT: "3002", HTTPS: ""});

        expect(createDevServerConfig(directory)).toMatchObject({
            host: "example.org",
            port: 3002,
            open: true,
            server: {type: "http"}
        });
    } finally {
        rmSync(directory, {recursive: true});
    }
});
