import assert from "node:assert/strict";
import test from "node:test";
import { microblogPostMarkdown, parseMicroblog } from "../microblog.ts";

test("parseMicroblog parses dates, uuids, and folded post bodies", () => {
    const posts = parseMicroblog(
        [
            "- date: \"2026-10-08T01:32:02+01:00\"",
            "  uuid: b1a5e595-0da1-4acd-acf9-e3d773db8db2",
            "  post: >",
            "      First post, continued",
            "      onto another line.",
            "- date: 2026-10-17",
            "  uuid: d0a248fd-7ad2-4f55-b5db-5ecdbd27ab6a",
            "  post: >",
            "      Second post.",
        ].join("\n"),
    );

    assert.equal(posts.length, 2);
    assert.equal(posts[0].date, "2026-10-08T01:32:02+01:00");
    assert.equal(posts[0].uuid, "b1a5e595-0da1-4acd-acf9-e3d773db8db2");
    assert.equal(posts[0].post, "First post, continued onto another line.");
    assert.equal(posts[1].date, "2026-10-17");
    assert.equal(posts[1].uuid, "d0a248fd-7ad2-4f55-b5db-5ecdbd27ab6a");
    assert.equal(posts[1].post, "Second post.");
});

test("parseMicroblog parses inline double-quoted posts with unicode escapes", () => {
    const posts = parseMicroblog(
        [
            "- date: 2025-12-11",
            "  uuid: 44529cc5-7bcf-4231-bade-eab242736228",
            "  post: \"A fuel indicator (\\u26FD) post.\"",
        ].join("\n"),
    );

    assert.equal(posts.length, 1);
    assert.equal(posts[0].post, "A fuel indicator (\u26FD) post.");
});

test("parseMicroblog parses array posts and trims each entry", () => {
    const posts = parseMicroblog(
        [
            "- date: 2026-12-01",
            "  uuid: 5ff2b8ac-93b1-4a9e-8f4e-4e4b6f2f8ee1",
            "  post:",
            "    - >",
            "      First entry, with",
            "      folded lines.",
            "    - Second entry.\n\n\n",
        ].join("\n"),
    );

    assert.equal(posts.length, 1);
    assert.deepEqual(posts[0].post, [
        "First entry, with folded lines.",
        "Second entry.",
    ]);
    assert.equal(
        microblogPostMarkdown(posts[0].post),
        "First entry, with folded lines.\nSecond entry.",
    );
});

test("parseMicroblog throws on an invalid entry", () => {
    assert.throws(
        () =>
            parseMicroblog(
                [
                    "- date: 2026-10-08",
                    "  uuid: b1a5e595-0da1-4acd-acf9-e3d773db8db2",
                    "  post: 42",
                ].join("\n"),
            ),
        /Invalid microblog entry/,
    );
});

test("parseMicroblog throws on a post without a uuid", () => {
    assert.throws(
        () =>
            parseMicroblog(
                [
                    "- date: 2026-10-08",
                    "  post: >",
                    "      A post without a uuid.",
                ].join("\n"),
            ),
        /missing a uuid/,
    );
});
