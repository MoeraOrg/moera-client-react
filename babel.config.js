module.exports = api => ({
    // Some ordinary imports in the client are used only as types.
    presets: [["@babel/preset-typescript", {onlyRemoveTypeImports: false}]],
    overrides: [{
        test: /\.tsx$/,
        presets: [["@babel/preset-react", {development: api.env("development")}]]
    }],
    env: {
        development: {plugins: ["react-refresh/babel"]},
        test: {
            plugins: [
                "@babel/plugin-transform-dynamic-import",
                "@babel/plugin-transform-export-namespace-from",
                "@babel/plugin-transform-modules-commonjs"
            ]
        }
    }
});
