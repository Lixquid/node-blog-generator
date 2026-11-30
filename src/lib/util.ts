/**
 * Generic utilities with no knowledge of the project. Anything that knows
 * about the blog or the project layout belongs in `paths.ts`; anything that
 * belongs to a specific feature belongs next to that feature.
 */

import { spawn, type SpawnSyncOptions } from "node:child_process";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

/** Gets `__filename` and `__dirname` from an `import.meta.url` value. */
export function fileInfo(importMetaUrl: string): {
    __filename: string;
    __dirname: string;
} {
    const __filename = fileURLToPath(importMetaUrl);
    const __dirname = dirname(__filename);
    return { __filename, __dirname };
}

/**
 * Executes a command as a child process, inheriting stdio.
 *
 * @param command The command to execute.
 * @param args Arguments to pass to the command.
 * @param options Additional options to pass to `spawn`.
 * @returns A promise that resolves when the child process exits, rejecting if
 *   the exit code is nonzero.
 */
export function run(
    command: string,
    args: string[],
    options: SpawnSyncOptions = { stdio: "inherit" },
): Promise<void> {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, options);
        child.on("close", (code) => {
            if (code === 0) {
                resolve();
            } else {
                reject(
                    new Error(
                        `Command "${command} ${args.join(" ")}" exited with code ${code}`,
                    ),
                );
            }
        });
        child.on("error", reject);
    });
}

/** Current date as an ISO-8601 string (YYYY-MM-DD). */
export function todayDate(): string {
    const now = new Date();
    return now.toISOString().slice(0, 10);
}

/** Current date as a compact YYYYMMDD string, used in folder names. */
export function todayDateParts(): string {
    const now = new Date();
    return [
        String(now.getFullYear()).padStart(4, "0"),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
    ].join("");
}
