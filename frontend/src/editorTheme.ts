/**
 * CodeMirror theme for the YAML and .env editors, coloured from design
 * tokens (`--dk-code-*` in styles/tokens.scss). The colours change with the
 * light/dark theme through CSS alone, so editors don't need reconfiguring.
 *
 * The dark values are Dracula's, which the editors used before.
 */
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

const view = EditorView.theme({
    "&": {
        color: "var(--dk-code-fg)",
    },
    ".cm-content": {
        caretColor: "var(--dk-code-caret)",
    },
    ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: "var(--dk-code-caret)",
    },
    ".cm-gutters": {
        color: "var(--dk-code-gutter)",
        borderRight: "none",
    },
});

const highlight = HighlightStyle.define([
    {
        tag: t.comment,
        color: "var(--dk-code-comment)",
    },
    {
        tag: [ t.string, t.special(t.brace) ],
        color: "var(--dk-code-string)",
    },
    {
        tag: [ t.number, t.self, t.bool, t.null ],
        color: "var(--dk-code-number)",
    },
    {
        tag: [ t.keyword, t.operator ],
        color: "var(--dk-code-keyword)",
    },
    {
        tag: [ t.definitionKeyword, t.typeName ],
        color: "var(--dk-code-type)",
    },
    {
        tag: t.definition(t.typeName),
        color: "var(--dk-code-fg)",
    },
    {
        tag: [ t.className, t.definition(t.propertyName), t.function(t.variableName), t.attributeName ],
        color: "var(--dk-code-property)",
    },
]);

export const editorTheme = [ view, syntaxHighlighting(highlight) ];
