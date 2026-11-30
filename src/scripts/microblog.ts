/**
 * The `microblog` script: prepends a new empty microblog post to
 * `blog/microblog.yml`, with the current local datetime and a freshly
 * generated random UUID. The post text is left empty, to be filled in later.
 */

import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

import { microblogFilename } from "../lib/paths.ts";

/**
 * Formats a `Date` as an ISO-8601 datetime in the local timezone, with a
 * `+HH:MM` / `-HH:MM` offset (matching the format already used in
 * `microblog.yml`).
 *
 * @param now The date to format.
 */
function localIsoDatetime(now: Date): string {
    const pad = (value: number): string => String(value).padStart(2, "0");

    const offsetMinutes = -now.getTimezoneOffset();
    const offsetSign = offsetMinutes < 0 ? "-" : "+";
    const offset = `${offsetSign}${pad(Math.floor(Math.abs(offsetMinutes) / 60))}:${pad(Math.abs(offsetMinutes) % 60)}`;

    return (
        `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` +
        `T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}` +
        offset
    );
}

export async function microblog(): Promise<void> {
    const contents = await readFile(microblogFilename, "utf8");

    const entry = [
        `- date: "${localIsoDatetime(new Date())}"`,
        `  uuid: ${randomUUID()}`,
        "  post: >",
        // A single indented blank line: parses as an empty string.
        "      ",
        "",
    ].join("\n");

    // Entries are listed newest first: insert the new entry before the first
    // existing one.
    const firstEntry = contents.indexOf("- ");
    if (firstEntry === -1) {
        await writeFile(microblogFilename, `${entry}\n`);
    } else {
        await writeFile(
            microblogFilename,
            `${contents.slice(0, firstEntry)}${entry}\n${contents.slice(firstEntry)}`,
        );
    }

    console.log(`Added an empty microblog post to ${microblogFilename}`);
}
