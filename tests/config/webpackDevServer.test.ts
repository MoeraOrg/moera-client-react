/** @jest-environment node */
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
