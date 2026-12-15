const {execFileSync} = require("node:child_process");
const {createHash} = require("node:crypto");

function git(...args) {
    return execFileSync("git", args, {encoding: "utf8", maxBuffer: 16 * 1024 * 1024});
}

module.exports = function getBuildNumber() {
    const revision = git("rev-parse", "--short", "HEAD").trim();
    if (!git("status", "--short")) {
        return revision;
    }

    const local = createHash("sha1").update(git("diff", "HEAD")).digest("hex").slice(0, 4);
    return `${revision}+${local}`;
};
