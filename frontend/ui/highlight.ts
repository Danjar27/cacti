import { HighlightStyle, LanguageDescription, type LanguageSupport, syntaxHighlighting } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { tags as t } from '@lezer/highlight';

/** Syntax colors, taken from the app's tokens. */
export const highlight = syntaxHighlighting(
	HighlightStyle.define([
		{ tag: [t.keyword, t.modifier, t.controlKeyword, t.operatorKeyword], color: 'var(--color-branch)' },
		{ tag: [t.string, t.special(t.string), t.regexp], color: 'var(--color-added)' },
		{ tag: [t.number, t.bool, t.null, t.atom], color: 'var(--color-warn)' },
		{ tag: [t.comment, t.docComment], color: 'var(--color-dim)', fontStyle: 'italic' },
		{ tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: 'var(--color-accent)' },
		{ tag: [t.typeName, t.className, t.namespace, t.tagName], color: 'var(--color-tag)' },
		{ tag: [t.propertyName, t.attributeName], color: 'var(--color-fg-strong)' },
		{ tag: [t.operator, t.punctuation, t.meta], color: 'var(--color-subtle)' },
		{ tag: [t.heading, t.strong], color: 'var(--color-fg-strong)', fontWeight: '600' },
		{ tag: t.link, color: 'var(--color-accent)', textDecoration: 'underline' },
		{ tag: t.invalid, color: 'var(--color-danger)' },
	]),
);

/** The language for a file name, loaded on demand; undefined for plain text. */
export async function languageFor(path: string): Promise<LanguageSupport | undefined> {
	const desc = LanguageDescription.matchFilename(languages, path.slice(path.lastIndexOf('/') + 1));
	return desc?.load().catch(() => undefined);
}
