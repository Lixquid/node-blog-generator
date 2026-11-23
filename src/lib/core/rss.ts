import type { ISODate } from "./types.ts";

/** The base URL that the site is deployed at. */
export const siteUrl = "https://blog.lixquid.com";

/** The URL of the author's main site. */
export const authorUrl = "https://lixquid.com";

/** The absolute path of the RSS feed on the site. */
export const rssPath = "/rss.xml";

/** The absolute path of the microblog RSS feed on the site. */
export const microblogRssPath = "/microblog/rss.xml";

/**
 * Escapes a string for inclusion in XML element text or attribute values.
 */
export function escapeXml(value: string): string {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&apos;");
}

/**
 * Formats an ISO-8601 date string (e.g. `2025-06-25`) as an RFC-822 date
 * (e.g. `Wed, 25 Jun 2025 00:00:00 GMT`) as required by RSS.
 */
export function formatRfc822(date: ISODate): string {
    return new Date(date).toUTCString();
}

/** Channel-level metadata for an RSS feed. */
export interface RssChannel {
    title: string;
    /** The absolute URL of the page the feed is about. */
    link: string;
    description: string;
    /** The site-relative path of the feed itself. */
    selfPath: string;
}

/** A single item in an RSS feed. */
export interface RssItem {
    /** Optional: RSS requires a title or a description on every item. */
    title: string | undefined;
    link: string;
    guid: string;
    guidIsPermaLink: boolean;
    date: ISODate;
    description: string | undefined;
}

/**
 * Renders an RSS 2.0 feed document for the given items, most recent first.
 */
function renderRssFeed(channel: RssChannel, posts: RssItem[]): string {
    const sorted = [...posts].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const items = sorted.map((post) => {
        const lines = [
            "        <item>",
            ...(post.title === undefined
                ? []
                : [`            <title>${escapeXml(post.title)}</title>`]),
            `            <link>${escapeXml(post.link)}</link>`,
            `            <guid isPermaLink="${post.guidIsPermaLink}">${
                escapeXml(post.guid)
            }</guid>`,
            `            <pubDate>${formatRfc822(post.date)}</pubDate>`,
        ];
        if (post.description !== undefined) {
            lines.push(
                `            <description>${
                    escapeXml(post.description)
                }</description>`,
            );
        }
        lines.push("        </item>");
        return lines.join("\n");
    });

    // The most recent post's date; omitted entirely for an empty blog.
    const lastBuildDate = sorted.length > 0
        ? `\n        <lastBuildDate>${formatRfc822(sorted[0].date)}</lastBuildDate>`
        : "";

    return [
        `<?xml version="1.0" encoding="UTF-8"?>`,
        `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
        `    <channel>`,
        `        <title>${escapeXml(channel.title)}</title>`,
        `        <link>${escapeXml(channel.link)}</link>`,
        `        <description>${escapeXml(channel.description)}</description>`,
        `        <language>en</language>${lastBuildDate}`,
        `        <atom:link href="${siteUrl}${channel.selfPath}" rel="self" type="application/rss+xml" />`,
        ...items,
        `    </channel>`,
        `</rss>`,
        "",
    ].join("\n");
}

/** The per-post data used to build the RSS feed. */
export interface RssPost {
    title: string;
    date: ISODate;
    slug: string;
    description: string | undefined;
}

/**
 * Renders an RSS 2.0 feed document for the given posts, most recent first.
 * Hidden posts should be filtered out by the caller.
 */
export function renderRss(posts: RssPost[]): string {
    return renderRssFeed(
        {
            title: "Lixquid's Blog",
            link: `${siteUrl}/`,
            description: "Posts from Lixquid's blog.",
            selfPath: rssPath,
        },
        posts.map((post): RssItem => ({
            title: post.title,
            link: `${siteUrl}/${post.slug}/`,
            guid: `${siteUrl}/${post.slug}/`,
            guidIsPermaLink: true,
            date: post.date,
            description: post.description,
        })),
    );
}

/** The per-post data used to build the microblog RSS feed. */
export interface MicroblogRssPost {
    date: ISODate;
    /** The HTML rendering of the post, used as the item description. */
    html: string;
    /** A unique, stable identifier for the post, used as the GUID. */
    id: string;
}

/**
 * Renders an RSS 2.0 feed document for the given microblog posts, most
 * recent first. Microblog posts have no titles or permalinks of their own,
 * so items are described by their full HTML content and link back to the
 * microblog index page.
 */
export function renderMicroblogRss(posts: MicroblogRssPost[]): string {
    return renderRssFeed(
        {
            title: "Lixquid's Microblog",
            link: `${siteUrl}/microblog/`,
            description: "Short posts from Lixquid's microblog.",
            selfPath: microblogRssPath,
        },
        posts.map((post): RssItem => ({
            title: undefined,
            link: `${siteUrl}/microblog/`,
            guid: post.id,
            guidIsPermaLink: false,
            date: post.date,
            description: post.html.trim(),
        })),
    );
}
