/**
 * General-purpose CLI for managing blog posts.
 *
 * Usage: node src/scripts.ts <script>
 *
 * Scripts:
 *   create             Interactively scaffold a new draft post.
 *   microblog          Append a new empty microblog post to `blog/microblog.yml`.
 *   undraft            Interactively publish a draft post, dating it to today.
 *   validate-microblog Check all microblog posts for common problems.
 */

import process from "node:process";

import { closeInput } from "./lib/scripts/prompts.ts";
import { create } from "./scripts/create.ts";
import { microblog } from "./scripts/microblog.ts";
import { undraft } from "./scripts/undraft.ts";
import { validateMicroblog } from "./scripts/validateMicroblog.ts";

async function main(): Promise<void> {
    const script = process.argv[2];
    switch (script) {
        case "create":
            return await create();
        case "microblog":
            return await microblog();
        case "undraft":
            return await undraft();
        case "validate-microblog":
            return await validateMicroblog();
        default:
            console.error(
                `Usage: node src/scripts.ts <script>\n\nScripts:\n  create             Create a new draft post.\n  microblog          Add an empty microblog post.\n  undraft            Publish a draft post, dated today.\n  validate-microblog Validate all microblog posts.`,
            );
            process.exit(1);
    }
}

try {
    await main();
} catch (error) {
    console.error(`Error: ${(error as Error).message}`);
    process.exitCode = 1;
} finally {
    closeInput();
}
