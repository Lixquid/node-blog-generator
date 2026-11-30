import { readFile } from "node:fs/promises";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { microblogFilename } from "../paths.ts";
import { iso8601DatetimeParser, type ISODate } from "./types.ts";

/** The raw Markdown contents of a post: one or more strings. */
export type MicroblogPostContent = string | string[];

/** A single microblog post. */
export interface MicroblogPost {
    date: ISODate;
    /** A UUID uniquely identifying the post. */
    uuid: string;
    /** The raw Markdown contents of the post. */
    post: MicroblogPostContent;
}

/**
 * Returns the full Markdown source of a post. An array of strings is
 * concatenated into a single string, with entries joined by newlines.
 *
 * @param post The raw post contents.
 */
export function microblogPostMarkdown(post: MicroblogPostContent): string {
    return Array.isArray(post) ? post.join("\n") : post;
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
    post: z.union([z.string(), z.array(z.string())]),
});

/**
 * Parses the contents of `microblog.yml`.
 *
 * The file is a YAML list of entries, each with a `date`, a `uuid`, and a
 * `post` which is either a string or an array of strings. Entries which do
 * not match the schema cause an error, so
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
            post: Array.isArray(result.data.post)
                ? result.data.post.map((part) => part.trimEnd())
                : result.data.post.trimEnd(),
        });
    }

    return posts;
}

/**
 * Loads and parses all microblog posts, sorted newest first.
 */
export async function getMicroblogPosts(): Promise<MicroblogPost[]> {
    const contents = await readFile(microblogFilename, "utf8");
    return parseMicroblog(contents).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
}
