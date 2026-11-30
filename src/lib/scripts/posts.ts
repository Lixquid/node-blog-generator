/**
 * Helpers for locating and manipulating post folders in the blog directory.
 */

import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";

import { blogDir } from "../paths.ts";

/** Prefix for folders containing draft posts. */
export const DRAFT_PREFIX = "DRAFT-";

/** Date used for draft posts; in the far future so they sort last. */
export const DRAFT_DATE = "9999-01-01";

/** Whether the given folder name is a draft post folder. */
export function isDraftFolder(folderName: string): boolean {
    return folderName.startsWith(DRAFT_PREFIX);
}

/** The path of a post's `index.md` file. */
export function indexMdPath(postDir: string): string {
    return join(postDir, "index.md");
}

/**
 * Extract the title from the front matter of a post's `index.md`, if present.
 */
export async function readPostTitle(postDir: string): Promise<string | null> {
    try {
        const contents = await readFile(indexMdPath(postDir), "utf8");
        return contents.match(/^title:\s*"(.+)"$/m)?.[1] ?? null;
    } catch {
        return null;
    }
}

/**
 * Ensures that a post folder does not exist yet, exiting the process
 * otherwise.
 *
 * @param postDir The path of the post folder.
 */
export async function ensureNotExists(postDir: string): Promise<void> {
    try {
        await access(postDir);
    } catch {
        // Expected: the folder should not exist yet.
        return;
    }
    console.error(`Error: ${postDir} already exists.`);
    process.exit(1);
}

/** The directory of the post with the given folder name. */
export function postDir(folderName: string): string {
    return join(blogDir, folderName);
}
