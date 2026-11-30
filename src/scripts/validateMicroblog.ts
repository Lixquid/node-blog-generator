/**
 * The `validate-microblog` script: checks the microblog for common problems.
 *
 * Every post in `microblog.yml` is printed, prefixed by a colored check or
 * cross, with its plaintext length (each fragment individually for fragmented
 * posts). Any problems are printed underneath, indented and colored:
 *   - `date` is a valid ISO-8601 date or datetime (warning if it is not a full
 *     datetime with a UTC offset, which is recommended).
 *   - `uuid` is a valid UUID (error if not).
 *   - Hashtags are separated by whitespace or terminated by `,`, `.`, or `!`
 *     (warning if not, per the recommendation in `blog/README.md`).
 *   - Each string entry of the post (posts may be a single string or an
 *     array of strings) is not longer than 280 characters of plaintext
 *     once Markdown syntax is stripped (warning if it is).
 *
 * A warning / error count is printed at the end; if there are any errors, the
 * script exits with status code 1.
 */

import process from "node:process";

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

const useColor = process.stdout.isTTY ?? false;

/** Wraps text in an ANSI color escape sequence if color is enabled. */
function color(code: number, text: string): string {
    return useColor ? `\x1b[${code}m${text}\x1b[0m` : text;
}

const green = (text: string) => color(32, text);
const yellow = (text: string) => color(33, text);
const red = (text: string) => color(31, text);
const grey = (text: string) => color(90, text);

/** The severity of a validation problem. */
type Severity = "warning" | "error";

/** A single problem found while validating a post. */
interface ValidationProblem {
    severity: Severity;
    message: string;
}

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
 * Validates a single microblog post, collecting one problem per issue found.
 *
 * @param post The post to validate.
 * @returns The problems found, in the order they were detected.
 */
function validatePost(post: MicroblogPost): ValidationProblem[] {
    const problems: ValidationProblem[] = [];
    const warn = (message: string) =>
        problems.push({ severity: "warning", message });
    const fail = (message: string) =>
        problems.push({ severity: "error", message });

    if (!uuidParser.safeParse(post.uuid).success) {
        fail(`uuid is not a valid UUID: ${post.uuid}`);
    }

    if (fullDatetimeParser.safeParse(post.date).success) {
        // A full ISO-8601 datetime with a UTC offset: as recommended.
    } else if (z.iso.date().safeParse(post.date).success) {
        warn(
            "date is date-only; a full datetime with a UTC offset is recommended.",
        );
    } else {
        fail("date is not a valid ISO-8601 date or datetime.");
    }

    // Hashtags are only hashtags when visible: URLs contain `#` fragments, and
    // inline code is not rendered as a hashtag, so strip both before scanning.
    // Entries are joined with a newline, which counts as whitespace.
    const hashtagText = markdownToPlaintext(microblogPostMarkdown(post.post), true)
        .replace(/https?:\/\/\S+/g, " ");

    for (const hashtag of findBadlySeparatedHashtags(hashtagText)) {
        warn(`hashtag ${hashtag} is not separated by whitespace.`);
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
            warn(
                `${label} ${plaintext.length} characters of plaintext, over the ${maxPostLength} character limit.`,
            );
        }
    }

    return problems;
}

/**
 * Formats the length label for a post: a single `n/280` length for
 * single-string posts, or one per fragment for fragmented posts, separated
 * by grey interpuncts.
 */
function postLengthLabel(post: MicroblogPost): string {
    const parts = Array.isArray(post.post) ? post.post : [post.post];
    return parts
        .map((part) => `${markdownToPlaintext(part).length}/${maxPostLength}`)
        .join(grey(" · "));
}

export async function validateMicroblog(): Promise<void> {
    const posts = await getMicroblogPosts();

    console.log(`Validating ${posts.length} microblog posts...\n`);

    let warningCount = 0;
    let errorCount = 0;

    for (const post of posts) {
        const problems = validatePost(post);
        warningCount += problems.filter((p) => p.severity === "warning").length;
        errorCount += problems.filter((p) => p.severity === "error").length;

        const mark = problems.length === 0
            ? green("✓")
            : red("✗");
        console.log(
            `${mark} ${post.uuid.slice(0, 8)} ${grey(post.date.slice(0, 10))}: ${postLengthLabel(post)}`,
        );

        for (const problem of problems) {
            const text = problem.severity === "error"
                ? red(`ERROR: ${problem.message}`)
                : yellow(`WARNING: ${problem.message}`);
            console.log(`    ${text}`);
        }
    }

    console.log(
        `\n${posts.length} posts checked: ${warningCount} warning(s), ${errorCount} error(s).`,
    );
    if (errorCount > 0) {
        process.exitCode = 1;
    }
}
