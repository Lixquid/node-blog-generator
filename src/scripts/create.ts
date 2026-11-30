/**
 * The `create` script: interactively scaffold a new draft post. Prompts for a
 * slug, name, description, and tags, then creates
 * `blog/DRAFT-<slug>/index.md` with the frontmatter prefilled.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";

import { tagsFilename } from "../lib/paths.ts";
import {
    DRAFT_DATE,
    DRAFT_PREFIX,
    ensureNotExists,
    indexMdPath,
    postDir,
} from "../lib/scripts/posts.ts";
import { promptList, promptRequired } from "../lib/scripts/prompts.ts";

export async function create(): Promise<void> {
    const slug = await promptRequired("Slug");
    const title = await promptRequired("Name");
    const description = await promptRequired("Description");
    const tags = await promptList("Tags");

    const folderName = `${DRAFT_PREFIX}${slug}`;
    const folder = postDir(folderName);

    await ensureNotExists(folder);

    await mkdir(folder, { recursive: true });

    const frontMatter = [
        "---",
        `title: "${title.replaceAll('"', '\\"')}"`,
        `date: "${DRAFT_DATE}"`,
        `description: "${description.replaceAll('"', '\\"')}"`,
        ...(tags.length ? ["tags:", ...tags.map((tag) => `    - ${tag}`)] : []),
        "hidden: true",
        "---",
        "",
    ].join("\n");

    await writeFile(indexMdPath(folder), frontMatter);
    console.log(`Created ${folder}/index.md`);

    if (tags.length > 0) {
        const knownTags = new Set(
            Object.keys(
                JSON.parse(await readFile(tagsFilename, "utf8")) as Record<
                    string,
                    unknown
                >,
            ),
        );
        const unknownTags = tags.filter((tag) => !knownTags.has(tag));
        if (unknownTags.length > 0) {
            console.warn(
                `Warning: tags not present in blog/tags.json: ${unknownTags.join(", ")}`,
            );
        }
    }
}
