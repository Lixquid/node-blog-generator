/**
 * Interactive prompt helpers for the CLI scripts. Backs all prompts with a
 * single readline interface, which is closed by `closeInput` once the script
 * is done.
 */

import * as readline from "node:readline";
import process from "node:process";

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: process.stdin.isTTY,
});

/**
 * Queue of lines read from stdin. Lines are buffered here as they arrive so
 * that answers piped into the script are not lost while awaiting between
 * prompts.
 */
const lines: string[] = [];

/** Waker resolving the prompt currently waiting for a line, if any. */
let waker: (() => void) | null = null;

/** Whether the input stream has closed. */
let closed = false;

rl.on("line", (line) => {
    lines.push(line);
    const pendingWaker = waker;
    waker = null;
    pendingWaker?.();
});

rl.on("close", () => {
    closed = true;
    const pendingWaker = waker;
    waker = null;
    pendingWaker?.();
});

/**
 * Prompt for one line. Returns null if the input stream closed before an
 * answer arrived.
 */
async function prompt(label: string): Promise<string | null> {
    process.stdout.write(`${label}: `);
    if (lines.length > 0) {
        return lines.shift() ?? null;
    }
    if (closed) {
        process.stdout.write("\n");
        return null;
    }
    return await new Promise<string | null>((resolve) => {
        waker = () => {
            resolve(lines.shift() ?? null);
        };
    });
}

/**
 * Prompt until a non-empty answer is given.
 */
export async function promptRequired(label: string): Promise<string> {
    for (;;) {
        const answer = await prompt(label);
        if (answer === null) {
            throw new Error(`Input ended without an answer for "${label}".`);
        }
        const trimmed = answer.trim();
        if (trimmed) {
            return trimmed;
        }
        console.error(`  ${label} is required.`);
    }
}

/**
 * Prompt with a comma-separated answer, returning a list of trimmed values.
 * Empty answers yield an empty list.
 */
export async function promptList(label: string): Promise<string[]> {
    const answer = await prompt(`${label} (comma-separated)`);
    if (answer === null) {
        throw new Error(`Input ended without an answer for "${label}".`);
    }
    const trimmed = answer.trim();
    if (!trimmed) {
        return [];
    }
    return trimmed.split(",").map((tag) => tag.trim()).filter(Boolean);
}

/** Closes the underlying input stream; call once when the script is done. */
export function closeInput(): void {
    rl.close();
}
