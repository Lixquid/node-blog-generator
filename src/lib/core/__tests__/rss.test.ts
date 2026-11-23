import assert from "node:assert/strict";
import test from "node:test";
import {
    escapeXml,
    formatRfc822,
    renderMicroblogRss,
    renderRss,
} from "../rss.ts";
import type { ISODate } from "../types.ts";

function isoDate(date: string): ISODate {
    return date as ISODate;
}

test("escapeXml escapes XML special characters", () => {
    assert.equal(
        escapeXml(`a & b < c > d " e ' f`),
        "a &amp; b &lt; c &gt; d &quot; e &apos; f",
    );
});

test("formatRfc822 formats ISO dates", () => {
    assert.equal(formatRfc822(isoDate("2024-01-01")), "Mon, 01 Jan 2024 00:00:00 GMT");
});

test("renderRss sorts posts newest-first and links them", () => {
    const xml = renderRss([
        {
            title: "Older Post",
            date: isoDate("2024-01-01"),
            slug: "20240101-older",
            description: "First & foremost",
        },
        {
            title: "Newer Post",
            date: isoDate("2024-03-01"),
            slug: "20240301-newer",
            description: undefined,
        },
    ]);

    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
    assert.match(xml, /<rss version="2.0" xmlns:atom=/);
    assert.match(xml, /<link>https:\/\/blog\.lixquid\.com\/<\/link>/);
    assert.match(xml, /<title>Lixquid&apos;s Blog<\/title>/);

    // Items appear newest-first.
    const newerIndex = xml.indexOf("20240301-newer");
    const olderIndex = xml.indexOf("20240101-older");
    assert.ok(newerIndex >= 0 && olderIndex >= 0 && newerIndex < olderIndex);

    // Permalink GUIDs, canonical post URLs, and RFC-822 publication dates.
    assert.match(
        xml,
        /<link>https:\/\/blog\.lixquid\.com\/20240101-older\/<\/link>/,
    );
    assert.match(
        xml,
        /<guid isPermaLink="true">https:\/\/blog\.lixquid\.com\/20240101-older\/<\/guid>/,
    );
    assert.match(xml, /<pubDate>Mon, 01 Jan 2024 00:00:00 GMT<\/pubDate>/);

    // Descriptions are escaped for XML.
    assert.match(xml, /<description>First &amp; foremost<\/description>/);
});

test("renderRss omits description elements when there is none", () => {
    const xml = renderRss([
        { title: "T", date: isoDate("2024-01-01"), slug: "s", description: undefined },
    ]);
    const item = xml.slice(xml.indexOf("<item>"), xml.indexOf("</item>"));
    assert.ok(item.includes("<title>T</title>"));
    assert.ok(!item.includes("<description>"));
});

test("renderRss omits lastBuildDate for an empty blog", () => {
    assert.doesNotMatch(renderRss([]), /<lastBuildDate>/);
    assert.doesNotMatch(renderRss([]), /<item>/);
});

test("renderRss includes the channel lastBuildDate", () => {
    const xml = renderRss([
        { title: "T", date: isoDate("2024-01-01"), slug: "a", description: undefined },
        { title: "T", date: isoDate("2024-03-01"), slug: "b", description: undefined },
    ]);
    assert.match(
        xml,
        /<lastBuildDate>Fri, 01 Mar 2024 00:00:00 GMT<\/lastBuildDate>/,
    );
});

test("renderMicroblogRss builds a self-contained microblog feed", () => {
    const xml = renderMicroblogRss([
        {
            date: isoDate("2024-01-01"),
            html: "Older <em>post</em>",
            id: "f0a248fd-7ad2-4f55-b5db-5ecdbd27ab6a",
        },
        {
            date: isoDate("2024-03-01"),
            html: "Newer post",
            id: "b1a5e595-0da1-4acd-acf9-e3d773db8db2",
        },
    ]);

    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
    assert.match(xml, /<title>Lixquid&apos;s Microblog<\/title>/);
    assert.match(xml, /<link>https:\/\/blog\.lixquid\.com\/microblog\/<\/link>/);
    assert.match(
        xml,
        /<atom:link href="https:\/\/blog\.lixquid\.com\/microblog\/rss\.xml" rel="self" type="application\/rss\+xml" \/>/,
    );

    // Items appear newest-first (by GUID position) and link back to the
    // microblog page.
    const newerIndex = xml.indexOf("b1a5e595-0da1-4acd-acf9-e3d773db8db2");
    const olderIndex = xml.indexOf("f0a248fd-7ad2-4f55-b5db-5ecdbd27ab6a");
    assert.ok(newerIndex >= 0 && olderIndex >= 0 && newerIndex < olderIndex);
    assert.match(
        xml,
        /<link>https:\/\/blog\.lixquid\.com\/microblog\/<\/link>/,
    );

    // Non-permalink GUIDs, publication dates, and HTML descriptions escaped
    // for XML.
    assert.match(
        xml,
        /<guid isPermaLink="false">f0a248fd-7ad2-4f55-b5db-5ecdbd27ab6a<\/guid>/,
    );
    assert.match(xml, /<pubDate>Mon, 01 Jan 2024 00:00:00 GMT<\/pubDate>/);
    assert.match(xml, /<description>Older &lt;em&gt;post&lt;\/em&gt;<\/description>/);

    // Items without titles omit the title element.
    assert.doesNotMatch(xml, /<title>[^L]/);
});

test("renderMicroblogRss omits lastBuildDate for an empty microblog", () => {
    assert.doesNotMatch(renderMicroblogRss([]), /<lastBuildDate>/);
    assert.doesNotMatch(renderMicroblogRss([]), /<item>/);
});
