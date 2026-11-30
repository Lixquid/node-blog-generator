import { z } from "zod";

declare const ISODateGuard: unique symbol;
/** A `string` that is a valid ISO-8601 date. */
export type ISODate = string & { [ISODateGuard]: true };

/** Parses a date-only ISO-8601 string (`2026-10-08`). */
export const iso8601DateParser = z
	.iso.date()
	.refine((v): v is ISODate => true);

/**
 * Parses an ISO-8601 date string, either date-only (`2026-10-08`) or a full
 * datetime with a UTC offset (`2026-10-08T01:32:02+01:00`).
 */
export const iso8601DatetimeParser = z
	.union([z.iso.date(), z.iso.datetime({ offset: true })])
	.refine((v): v is ISODate => true);

declare const SlugGuard: unique symbol;
/** A `string` that is a slug for a post. */
export type Slug = string & { [SlugGuard]: true };

declare const TitleGuard: unique symbol;
/** A `string` that is the title of a post. */
export type Title = string & { [TitleGuard]: true };

declare const PathGuard: unique symbol;
/** A `string` that is a path to a file. */
export type Path = string & { [PathGuard]: true };

declare const HTMLTextGuard: unique symbol;
/** A `string` that is valid HTML. */
export type HTMLText = string & { [HTMLTextGuard]: true };

export const FrontMatterParser = z.object({
	title: z.string().refine((v) => v as Title),
	date: iso8601DateParser,
	edited: iso8601DateParser.optional(),
	description: z.string().optional(),
	tags: z.array(z.string()),
	hidden: z.boolean().default(false),
	related: z.array(z.string()).optional(),
});

export type FrontMatter = z.infer<typeof FrontMatterParser>;

export interface PostData {
	/** The name of the folder the post is in. */
	slug: Slug;
	/** The full resolved path to the `index.md` of the post. */
	filename: Path;
	/** The full content of the `index.md` file, without the front matter. */
	body: string;

	/** The parsed front matter of the post. */
	frontMatter: FrontMatter;
	previousPost:
		| {
				slug: Slug;
				title: Title;
		  }
		| undefined;
	nextPost:
		| {
				slug: Slug;
				title: Title;
		  }
		| undefined;
}
