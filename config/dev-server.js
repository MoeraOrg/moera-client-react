const {existsSync, readFileSync} = require("node:fs");
const {join} = require("node:path");
const {parseEnv} = require("node:util");

module.exports = function devServer(directory = process.cwd()) {
    const env = {};
    for (const name of [".env", ".env.development", ".env.local", ".env.development.local"]) {
        const file = join(directory, name);
        if (existsSync(file)) {
            Object.assign(env, parseEnv(readFileSync(file, "utf8")));
        }
    }
    const {HOST, PORT, BROWSER, HTTPS, SSL_CRT_FILE, SSL_KEY_FILE} = {...env, ...process.env};
    return {
        host: HOST || "0.0.0.0",
        port: Number(PORT) || 3000,
        open: BROWSER !== "none",
        static: false,
        historyApiFallback: {disableDotRule: true},
        server: {
            type: HTTPS === "true" ? "https" : "http",
            options: SSL_CRT_FILE && SSL_KEY_FILE ? {cert: SSL_CRT_FILE, key: SSL_KEY_FILE} : {}
        }
    };
};
