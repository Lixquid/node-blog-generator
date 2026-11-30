import assert from "node:assert/strict";
import test from "node:test";
import {
    findBadlySeparatedHashtags,
    markdownToPlaintext,
} from "../validateMicroblog.ts";

test("markdownToPlaintext strips markdown syntax", () => {
    assert.equal(
        markdownToPlaintext(
            "Some **bold** and *italic* with `code` and [a link](https://example.com).",
        ),
        "Some bold and italic with code and a link.",
    );
});

test("markdownToPlaintext strips images to their alt text", () => {
    assert.equal(
        markdownToPlaintext("Before ![alt text](image.png) after."),
        "Before alt text after.",
    );
});

test("markdownToPlaintext joins block tokens with newlines", () => {
    assert.equal(
        markdownToPlaintext("First paragraph.\n\n- one\n- two\n"),
        "First paragraph.\n\none\ntwo",
    );
});

test("findBadlySeparatedHashtags finds hashtags without leading whitespace", () => {
    assert.deepEqual(
        findBadlySeparatedHashtags("word#hashtag with a space"),
        ["#hashtag"],
    );
});

test("findBadlySeparatedHashtags accepts hashtags terminated by , . or !", () => {
    assert.deepEqual(
        findBadlySeparatedHashtags("A #hashtag, a #hashtag. and a #hashtag!"),
        [],
    );
});

test("findBadlySeparatedHashtags finds hashtags with other trailing punctuation", () => {
    assert.deepEqual(
        findBadlySeparatedHashtags("A #hashtag; and a #hashtag?"),
        ["#hashtag", "#hashtag"],
    );
});

test("findBadlySeparatedHashtags accepts properly separated hashtags", () => {
    assert.deepEqual(
        findBadlySeparatedHashtags(
            "A #properly_separated1 hashtag, and one at the end #End",
        ),
        [],
    );
});
