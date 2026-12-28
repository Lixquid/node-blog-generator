import { join, resolve, sep } from "node:path";
import type { ViteDevServer } from "vite";
import { SiteGenerator } from "./lib/core/generator.ts";
import { outDir } from "./lib/paths.ts";
import {
    createAlertBlockquotesTransformer,
    createCodeBlockTransformer,
} from "./transformers/index.ts";
import { createPostTransformer } from "./transformers/createPostTransformer.ts";
import { watchCommand } from "./watcher.ts";

/** The shared transformer pipeline, used by all commands. */
const transformer = createPostTransformer(
    createAlertBlockquotesTransformer(),
    createCodeBlockTransformer(),
);

/** Creates a generator with the standard transformer pipeline. */
export function createGenerator(devMode = false): SiteGenerator {
    return new SiteGenerator(transformer, devMode);
}

//#region build

/** Builds either the entire site, or a single post if `slug` is given. */
export async function buildCommand(slug?: string): Promise<void> {
    const generator = createGenerator();
    if (slug) {
        await generator.buildPosts([slug]);
        console.log(`Built post ${slug} to ${join(outDir, slug)}`);
    } else {
        await generator.buildAll();
        console.log(`Built site to ${outDir}`);
    }
}

//#endregion

//#region serve

let viteServer: ViteDevServer | undefined;

/**
 * Serves the `out` directory over HTTP on port 8080, using Vite's dev
 * server. Does not build anything; run the `build` command first.
 *
 * @param ignoreGenerated Ignore generated files in Vite's watcher during dev.
 */
export async function serveCommand(ignoreGenerated = false): Promise<void> {
    const { createServer } = await import("vite");
    viteServer = await createServer({
        // Point at the real config file: Vite resolves `configFile` relative
        // to the inline `root` (`out`), which has no config of its own.
        configFile: resolve(
            join(import.meta.dirname ?? ".", "..", "vite.config.ts"),
        ),
        root: outDir,
        server: {
            port: 8080,
            host: true,
            // During `dev`, the source watcher rebuilds `out` itself. Do not
            // let Vite reload while those generated files are being written;
            // the post-build callback below sends the single reload instead.
            ...(ignoreGenerated
                ? {
                      watch: {
                          ignored: [
                              (file: string) =>
                                  resolve(file) === outDir ||
                                  resolve(file).startsWith(outDir + sep),
                          ],
                      },
                  }
                : {}),
        },
        appType: "mpa",
        // The site is plain static HTML with no bare-module imports; skip
        // the esbuild dependency scanner entirely (it otherwise races the
        // watcher rebuilding `out` while the server starts).
        optimizeDeps: { noDiscovery: true },
    });
    await viteServer.listen();
    console.log(`Serving ${outDir} at http://localhost:8080/`);
}

//#endregion

//#region watch

/**
 * Builds the site, starts the preview server, and watches for changes,
 * rebuilding single posts or the entire site as appropriate.
 */
export async function devCommand(): Promise<void> {
    // Dev mode: hidden posts are shown in the post index (but not in tag
    // pages or the RSS feed).
    const generator = createGenerator(true);
    await generator.buildAll();
    await serveCommand(true);
    await watchCommand(generator, () => {
        // Generated files are ignored by Vite's watcher, so invalidate every
        // transformed module (including site and post JS/CSS) explicitly.
        // The reload then re-fetches HTML, images, fonts, and other assets.
        viteServer?.moduleGraph.invalidateAll();
        // The source watcher owns reloads in dev. Send one unconditional
        // reload after all generated files have been written.
        viteServer?.ws.send({ type: "full-reload", path: "*" });
    });

    // Wait forever, or until interrupted.
    return new Promise(() => {});
}

//#endregion
