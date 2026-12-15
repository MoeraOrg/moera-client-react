const {basename} = require("node:path");

module.exports = {
    process(source, filename) {
        const name = JSON.stringify(basename(filename));
        if (filename.endsWith(".isvg")) {
            return {code: `const React = require("react");
                exports.ReactComponent = props => React.createElement("svg", props, ${name});`};
        }
        return {code: `module.exports = ${name};`};
    }
};
