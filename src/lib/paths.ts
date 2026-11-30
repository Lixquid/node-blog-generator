/**
 * Locations of the project's directories and well-known files.
 *
 * All knowledge of the project layout lives here, so that moving a directory
 * only requires updating this file.
 */

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

import { fileInfo } from "./util.ts";

/**
 * The root directory of the project: the closest ancestor of `src/lib` that
 * contains a `package.json` file.
 */
export const projectRoot: string = (() => {
    let dir = fileInfo(import.meta.url).__dirname;
    while (!existsSync(join(dir, "package.json"))) {
        const parent = dirname(dir);
        if (parent === dir) {
            throw new Error("Could not locate the project root directory.");
        }
        dir = parent;
    }
    return dir;
})();

/** The directory containing all blog post folders. */
export const blogDir = join(projectRoot, "blog");

/** The directory that the site is built into. */
export const outDir = join(projectRoot, "out");

/** The directory of static site-wide assets. */
export const assetsDir = join(projectRoot, "src", "assets");

/** The filename of the tag catalog. */
export const tagsFilename = join(blogDir, "tags.json");

/** The filename of the microblog source file. */
export const microblogFilename = join(blogDir, "microblog.yml");
