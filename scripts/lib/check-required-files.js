const fs = require("node:fs");
const path = require("node:path");
const chalk = require("react-dev-utils/chalk");

function checkRequiredFiles(files) {
    for (const file of files) {
        try {
            fs.accessSync(file, fs.constants.F_OK);
        } catch {
            console.log(chalk.red("Could not find a required file."));
            console.log(chalk.red("  Name: ") + chalk.cyan(path.basename(file)));
            console.log(chalk.red("  Searched in: ") + chalk.cyan(path.dirname(file)));
            return false;
        }
    }
    return true;
}

module.exports = checkRequiredFiles;
