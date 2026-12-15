const path = require("node:path");
const webpack = require("webpack");
const ReactRefreshPlugin = require("@pmmmwh/react-refresh-webpack-plugin");
const WorkerUrlPlugin = require("worker-url/plugin");

const getBuildNumber = require("./config/build-number");
const devServer = require("./config/dev-server");

const src = path.resolve(__dirname, "src");

function postcss(...plugins) {
    return {
        loader: "postcss-loader",
        options: {
            postcssOptions: {
                plugins: [
                    ["@csstools/postcss-global-data", {files: [path.join(src, "ui/breakpoints.css")]}],
                    ["postcss-preset-env", {stage: 3, features: {"custom-media-queries": true}}],
                    ...plugins
                ]
            }
        }
    };
}

// The client switches Bootstrap stylesheets when the document direction changes.
function bootstrap(direction) {
    return {
        test: /bootstrap\.scss$/,
        resourceQuery: new RegExp(`^\\?${direction}$`),
        type: "asset/resource",
        generator: {filename: `static/css/bootstrap.${direction}.[contenthash:8].css`},
        use: [
            direction === "rtl" ? postcss("rtlcss") : postcss(),
            {
                loader: "sass-loader",
                options: {
                    sassOptions: {
                        style: "expanded", // Keep Bootstrap's RTLCSS directives for PostCSS.
                        quietDeps: true,
                        silenceDeprecations: ["import"]
                    }
                }
            }
        ]
    };
}

module.exports = (_, {mode = "production"}) => {
    const production = mode === "production";
    const buildNumber = getBuildNumber();
    const filename = production ? "[name].[contenthash:8]" : "[name]";

    return {
        mode,
        entry: {
            main: "./src/index.html",
            ...(production && {
                "service-worker": {import: "./src/service-worker.ts", filename: "service-worker.js"}
            })
        },
        output: {
            path: path.resolve(__dirname, "build"),
            clean: true,
            copy: "public",
            publicPath: "/",
            htmlFilename: "index.html",
            filename: `static/js/${filename}.js`,
            cssFilename: `static/css/${filename}.css`,
            cssChunkFilename: `static/css/${filename}.css`,
            assetModuleFilename: "static/media/[name].[contenthash:8][ext]"
        },
        devtool: production ? "source-map" : "cheap-module-source-map",
        experiments: {css: true},
        resolve: {
            tsconfig: true,
            extensions: [".ts", ".tsx", "..."],
            // workerpool also supports Node workers.
            fallback: {os: false, worker_threads: false, child_process: false}
        },
        module: {
            strictExportPresence: true,
            parser: {
                // Icons and the manifest keep their public URLs.
                html: {sources: [{tag: "script", attribute: "src", type: "script"}]}
            },
            rules: [
                // The ESM build probes for optional date-fns-tz via a dynamic CommonJS require.
                {test: /react-datepicker[/\\]dist[/\\]index\.es\.js$/, type: "javascript/esm"},
                {
                    test: /\.tsx?$/,
                    include: src,
                    loader: "babel-loader",
                    options: {envName: mode, cacheDirectory: true}
                },
                {
                    test: /\.isvg$/,
                    loader: "@svgr/webpack",
                    options: {exportType: "named", titleProp: true, svgo: false}
                },
                {test: /\.jpg$/, type: "asset/resource"},
                // Keep imported styles even when a package omits CSS from sideEffects (e.g. @videojs/react).
                {test: /\.css$/, sideEffects: true, use: [postcss()]},
                bootstrap("ltr"),
                bootstrap("rtl")
            ]
        },
        optimization: {
            // The service worker must be loadable on its own.
            splitChunks: {chunks: chunk => chunk.name !== "service-worker"}
        },
        plugins: [
            new WorkerUrlPlugin(),
            new webpack.ProvidePlugin({process: "process/browser", Buffer: ["buffer", "Buffer"]}),
            new webpack.DefinePlugin({BUILD_NUMBER: JSON.stringify(buildNumber)}),
            function buildMark(compiler) {
                compiler.hooks.thisCompilation.tap("BuildMark", compilation => {
                    compilation.emitAsset("BUILD.txt", new webpack.sources.RawSource(buildNumber));
                });
            },
            !production && new ReactRefreshPlugin({overlay: false})
        ],
        devServer: !production && devServer(),
        stats: "errors-warnings",
        performance: false
    };
};
