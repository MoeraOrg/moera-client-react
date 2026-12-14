/** @jest-environment node */
import { afterEach, expect, jest, test } from '@jest/globals';

import createDevServerConfig from "../../config/webpackDevServer.config";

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

    expect(createDevServerConfig(undefined, "localhost").server).toEqual({type, options: {}});
});
