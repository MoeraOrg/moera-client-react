const esmPackages = [
    "intl-messageformat", "@formatjs", "sanitize-html", "htmlparser2", "domhandler",
    "domutils", "domelementtype", "dom-serializer", "entities"
];

module.exports = {
    roots: ["<rootDir>/src", "<rootDir>/tests"],
    modulePaths: ["<rootDir>/src"],
    testEnvironment: "jsdom",
    globals: {BUILD_NUMBER: "test"},
    resetMocks: true,
    collectCoverageFrom: ["src/**/*.{js,ts,tsx}", "!src/**/*.d.ts"],
    transform: {
        "^.+\\.[cm]?[jt]sx?$": "babel-jest",
        "^.+\\.(css|jpg|isvg)$": "<rootDir>/tests/assetTransform.js"
    },
    transformIgnorePatterns: [`node_modules/(?!(${esmPackages.join("|")})/).+\\.[cm]?js$`]
};
