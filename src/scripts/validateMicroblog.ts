/**
 * The `validate-microblog` script: checks the microblog for common problems.
 *
 * For every post in `microblog.yml`, this validates:
 *   - `date` is a valid ISO-8601 date or datetime (warning if it is not a full
 *     datetime with a UTC offset, which is recommended).
 *   - `uuid` is a valid UUID (error if not).
 *   - Hashtags are separated by whitespace or terminated by `,`, `.`, or `!`
 *     (warning if not, per the recommendation in `blog/README.md`).
 *   - Each string entry of the post (posts may be a single string or an
 *     array of strings) is not longer than 280 characters of plaintext
 *     once Markdown syntax is stripped (warning if it is).
 */

import { Marked, type Tokens } from "marked";
import { z } from "zod";

import {
    getMicroblogPosts,
    microblogPostMarkdown,
    type MicroblogPost,
} from "../lib/core/microblog.ts";

/** The maximum plaintext length of a microblog post before warning. */
const maxPostLength = 280;

const fullDatetimeParser = z.iso.datetime({ offset: true });
const uuidParser = z.uuid();

const marked = new Marked();

/**
 * Converts a single `marked` token into its plaintext contents, recursively
 * flattening nested tokens. Markdown syntax (emphasis, links, images, inline
 * code, ...) is removed, keeping only the visible text.
 *
 * @param token The token to flatten.
 */
function tokenToPlaintext(token: Tokens.Generic, skipCode: boolean): string {
    // List tokens nest their items in a separate `items` property.
    if (token.type === "list" && Array.isArray(token.items)) {
        return token.items
            .map((item) => tokenToPlaintext(item, skipCode))
            .join("\n");
    }
    if (Array.isArray((token as { tokens?: unknown }).tokens)) {
        return (token.tokens as Tokens.Generic[])
            .map((child) => tokenToPlaintext(child, skipCode))
            .join("");
    }
    // Images render no visible text by default; use their alt text.
    if (token.type === "image") {
        return typeof token.text === "string" ? token.text : "";
    }
    if (token.type === "hr" || token.type === "br") {
        return " ";
    }
    if (token.type === "codespan") {
        return skipCode ? "" : token.text;
    }
    if (typeof token.text === "string") {
        return token.text;
    }
    if (typeof token.raw === "string") {
        return token.raw;
    }
    return "";
}

/**
 * Strips Markdown syntax from a string, leaving only the plaintext that would
 * be visible when rendered. Block-level tokens are joined with newlines so
 * that separate paragraphs or list items do not run into each other.
 *
 * @param markdown The Markdown source to flatten.
 */
export function markdownToPlaintext(
    markdown: string,
    skipCode = false,
): string {
    const tokens = marked.lexer(markdown);
    return tokens
        .map((token) => tokenToPlaintext(token, skipCode))
        .join("\n")
        .trim()
        // Block joins and blank-line tokens can produce runs of blank lines.
        .replace(/\n{3,}/g, "\n\n");
}

/**
 * Finds all hashtags which are not separated by whitespace, as recommended in
 * `blog/README.md`: a hashtag must have a space (or string boundary) before
 * and after it. As an exception, a hashtag may be terminated by `,`, `.`, or
 * `!` instead of trailing whitespace.
 *
 * @param text The plaintext to check.
 * @returns The raw hashtags which are improperly separated.
 */
export function findBadlySeparatedHashtags(text: string): string[] {
    const bad: string[] = [];
    for (const match of text.matchAll(/#[A-Za-z0-9_]+/g)) {
        const before = match.index > 0 ? text[match.index - 1] : undefined;
        const after = match.index + match[0].length < text.length
            ? text[match.index + match[0].length]
            : undefined;
        if ((before !== undefined && !/\s/.test(before)) ||
            (after !== undefined && !/[\s,.!]/.test(after))) {
            bad.push(match[0]);
        }
    }
    return bad;
}

/**
 * Validates a single microblog post, printing an error or warning for each
 * problem found.
 *
 * @param post The post to validate.
 * @returns Whether any errors (not just warnings) were reported.
 */
function validatePost(post: MicroblogPost): boolean {
    let hasErrors = false;
    const prefix = `  ${post.date}:`;

    if (!uuidParser.safeParse(post.uuid).success) {
        console.error(`${prefix} ERROR: uuid is not a valid UUID: ${post.uuid}`);
        hasErrors = true;
    }

    if (
        fullDatetimeParser.safeParse(post.date).success
    ) {
        // A full ISO-8601 datetime with a UTC offset: as recommended.
    } else if (z.iso.date().safeParse(post.date).success) {
        console.warn(
            `${prefix} WARNING: date is date-only; a full datetime with a UTC offset is recommended.`,
        );
    } else {
        console.error(
            `${prefix} ERROR: date is not a valid ISO-8601 date or datetime.`,
        );
        hasErrors = true;
    }

    // Hashtags are only hashtags when visible: URLs contain `#` fragments, and
    // inline code is not rendered as a hashtag, so strip both before scanning.
    // Entries are joined with a newline, which counts as whitespace.
    const hashtagText = markdownToPlaintext(microblogPostMarkdown(post.post), true)
        .replace(/https?:\/\/\S+/g, " ");

    for (const hashtag of findBadlySeparatedHashtags(hashtagText)) {
        console.warn(
            `${prefix} WARNING: hashtag ${hashtag} is not separated by whitespace.`,
        );
    }

    // Validate the length of each individual string entry: posts may be a
    // single string or an array of strings, rendered joined with newlines.
    const parts = Array.isArray(post.post) ? post.post : [post.post];
    const total = parts.length;
    for (const [index, part] of parts.entries()) {
        const plaintext = markdownToPlaintext(part);
        if (plaintext.length > maxPostLength) {
            const label = total > 1
                ? `part ${index + 1}/${total} of the post is`
                : "post is";
            console.warn(
                `${prefix} WARNING: ${label} ${plaintext.length} characters of plaintext, over the ${maxPostLength} character limit.`,
            );
        }
    }

    return hasErrors;
}

export async function validateMicroblog(): Promise<void> {
    const posts = await getMicroblogPosts();

    console.log(`Validating ${posts.length} microblog posts...`);

    const hasErrors = posts.map(validatePost).some((value) => value);

    if (hasErrors) {
        throw new Error(`Microblog validation failed.`);
    }
    console.log("Microblog validation succeeded.");
}
