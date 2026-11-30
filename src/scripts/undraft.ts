/**
 * The `undraft` script: interactively publish a draft post. Lists all draft
 * posts, prompts for a selection, then renames the folder to today's date and
 * updates the published date (dropping the `hidden` flag).
 */

import { readdir, readFile, rename, writeFile } from "node:fs/promises";

import { blogDir } from "../lib/paths.ts";
import { todayDate, todayDateParts } from "../lib/util.ts";
import {
    DRAFT_DATE,
    DRAFT_PREFIX,
    ensureNotExists,
    indexMdPath,
    isDraftFolder,
    postDir,
    readPostTitle,
} from "../lib/scripts/posts.ts";
import { promptRequired } from "../lib/scripts/prompts.ts";

export async function undraft(): Promise<void> {
    const draftFolders = (await readdir(blogDir, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && isDraftFolder(entry.name))
        .map((entry) => entry.name)
        .sort();

    if (draftFolders.length === 0) {
        console.log("No draft posts found.");
        return;
    }

    console.log("Draft posts:");
    for (let index = 0; index < draftFolders.length; ++index) {
        const title = await readPostTitle(postDir(draftFolders[index]));
        console.log(
            `  ${index + 1}. ${draftFolders[index]}${title ? ` (${title})` : ""}`,
        );
    }

    let selection = -1;
    for (;;) {
        const answer = await promptRequired("Number");
        const parsed = Number.parseInt(answer, 10);
        if (parsed >= 1 && parsed <= draftFolders.length) {
            selection = parsed - 1;
            break;
        }
        console.error(`  Enter a number between 1 and ${draftFolders.length}.`);
    }

    const draftFolderName = draftFolders[selection];
    const draftSlug = draftFolderName.slice(DRAFT_PREFIX.length);

    const newFolderName = `${todayDateParts()}-${draftSlug}`;
    const newFolder = postDir(newFolderName);

    await ensureNotExists(newFolder);

    await rename(postDir(draftFolderName), newFolder);

    const indexMdFile = indexMdPath(newFolder);
    const contents = await readFile(indexMdFile, "utf8");
    const updated = contents
        .replace(`date: "${DRAFT_DATE}"`, `date: "${todayDate()}"`)
        .replace(/^hidden: true\n/m, "");
    await writeFile(indexMdFile, updated);

    console.log(`Published ${newFolder}/index.md`);
}
