import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { fileInfo } from "../util.ts";
import { iso8601DatetimeParser, type ISODate } from "./types.ts";

const { __dirname } = fileInfo(import.meta.url);

/** The path of the microblog source file, inside the blog directory. */
// src/lib/core -> src -> project root -> blog.
const microblogPath = join(
    __dirname,
    "..",
    "..",
    "..",
    "blog",
    "microblog.yml",
);

/** A single microblog post. */
export interface MicroblogPost {
    date: ISODate;
    /** A UUID uniquely identifying the post. */
    uuid: string;
    /** The raw Markdown contents of the post. */
    post: string;
}

/**
 * Schema for a single microblog entry in `microblog.yml`.
 *
 * Dates may be date-only (`2026-10-08`) or full ISO-8601 datetimes with a
 * UTC offset (`2026-10-08T01:32:02+01:00`).
 */
export const MicroblogPostParser = z.object({
    date: iso8601DatetimeParser,
    uuid: z.string(),
    post: z.string(),
});

/**
 * Parses the contents of `microblog.yml`.
 *
 * The file is a YAML list of entries, each with a `date`, a `uuid`, and a
 * `post` string. Entries which do not match the schema cause an error, so
 * that malformed posts fail loudly instead of being silently dropped.
 *
 * @param contents The raw contents of the `microblog.yml` file.
 * @returns The parsed posts, in the order they appear in the file.
 * @throws If the file is not a list of valid microblog entries.
 */
export function parseMicroblog(contents: string): MicroblogPost[] {
    const entries: unknown = parseYaml(contents);
    if (!Array.isArray(entries)) {
        throw new Error("microblog.yml must be a YAML list of post entries.");
    }

    const posts: MicroblogPost[] = [];
    for (const entry of entries) {
        const result = MicroblogPostParser.safeParse(entry);
        if (!result.success) {
            // Give a friendlier message for the most common mistake: an
            // entry with no uuid.
            const issue = result.error.issues[0];
            if (issue?.path[0] === "uuid") {
                const { date } = entry as { date?: unknown };
                throw new Error(
                    `Microblog post dated ${date} is missing a uuid.`,
                );
            }
            throw new Error(`Invalid microblog entry: ${result.error.message}`);
        }
        posts.push({
            date: result.data.date,
            uuid: result.data.uuid,
            // Folded block scalars (`>`) keep a single trailing newline
            // ("clip" chomping), which is not wanted in the rendered Markdown.
            post: result.data.post.trimEnd(),
        });
    }

    return posts;
}

/**
 * Loads and parses all microblog posts, sorted newest first.
 */
export async function getMicroblogPosts(): Promise<MicroblogPost[]> {
    const contents = await readFile(microblogPath, "utf8");
    return parseMicroblog(contents).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
}
