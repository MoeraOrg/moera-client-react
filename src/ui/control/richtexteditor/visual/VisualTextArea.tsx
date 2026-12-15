import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Path, Range } from 'slate';
import { Editable, ReactEditor, useSlateStatic } from 'slate-react';
import isHotkey from 'is-hotkey';

import * as Browser from "ui/browser";
import {
    UI_EVENT_COMMENT_QUOTE,
    UI_EVENT_MEDIA_COMPRESSED,
    UI_EVENT_OPEN_MENTION,
    UiEventCommentQuote,
    UiEventMediaCompressed,
    UiEventOpenMention
} from "ui/ui-events";
import { useRichTextEditorCommands } from "ui/control/richtexteditor/rich-text-editor-commands-context";
import { useEditorDropzone } from "ui/control/richtexteditor/media/editor-dropzone";
import { useStickerInput } from "ui/control/richtexteditor/media/rich-text-editor-media-context";
import { safeImportScripture } from "ui/control/richtexteditor/visual/scripture-html";
import VisualRenderElement from "ui/control/richtexteditor/visual/VisualRenderElement";
import VisualRenderLeaf from "ui/control/richtexteditor/visual/VisualRenderLeaf";
import {
    createListItemElement,
    createParagraphElement,
    createScriptureText,
    isScriptureText,
    ListItemElement
} from "ui/control/richtexteditor/visual/scripture";
import {
    findWrappingElement,
    isSelectionInElement,
    scriptureReplaceSmileys,
    scriptureReplaceUrl
} from "ui/control/richtexteditor/visual/scripture-editor";
import { htmlEntities } from "util/html";
import { formatFullName } from "util/names";
import "ui/entry/Entry.css";
import "./VisualTextArea.css";

export interface VisualTextAreaProps {
    name: string;
    rows?: number;
    minHeight?: string | null;
    maxHeight?: string | null;
    placeholder?: string;
    autoFocus?: boolean;
    disabled?: boolean;
    smileysEnabled?: boolean;
    commentQuote?: boolean;
    submitKey?: string;
    onSubmit?: () => void;
    onBlur?: (event: React.FocusEvent) => void;
}

export default function VisualTextArea({
    name, rows, minHeight, maxHeight, placeholder, autoFocus, disabled, smileysEnabled, commentQuote, submitKey,
    onSubmit, onBlur
}: VisualTextAreaProps) {
    const editor = useSlateStatic() as ReactEditor;
    const textArea = useRef<HTMLDivElement>(null);
    const dropzoneProps = useEditorDropzone(textArea, "visual-text-area entry-text");
    useStickerInput(textArea);
    const {
        inBlockquote, inList, headingLevel, inVoid, inCodeBlock, inFormula, inImageEmbedded, inImageAttached,
        focus, formatMention, formatFormula, formatImage, replaceMedia, handleHotKeys,
    } = useRichTextEditorCommands();

    const [isSubmitKey, isHardEnter, isSoftEnter] = useMemo(() => {
        const submitHotkey = !Browser.isTouchScreen()
            ? submitKey?.toLowerCase().replace("ctrl-", "mod-").replaceAll("-", "+")
            : undefined;
        return [
            submitHotkey ? isHotkey(submitHotkey) : () => false,
            submitHotkey === "enter" ? isHotkey("Mod+Enter") : isHotkey("Enter"),
            submitHotkey != null ? isHotkey("Shift+Enter") : isHotkey(["Mod+Enter", "Shift+Enter"])
        ];
    }, [submitKey]);

    const onHardEnter = (event: React.KeyboardEvent) => {
        if (editor.selection == null) {
            return; // should never happen
        }

        if (inBlockquote) {
            const [, path] = findWrappingElement(editor, "paragraph") ?? [null, null];
            if (path != null && editor.string(path) === "") {
                editor.liftNodes();
                event.preventDefault();
            }
        }
        if (inList) {
            const [listItem, path] = findWrappingElement<ListItemElement>(editor, "list-item") ?? [null, null];
            if (path != null && editor.string(path) === "") {
                if (listItem.level > 1) {
                    editor.setNodes(createListItemElement(listItem.ordered, listItem.level - 1, []));
                } else {
                    editor.setNodes(createParagraphElement([]));
                }
                event.preventDefault();
            }
        }
        if (headingLevel > 0 || inCodeBlock) {
            const [, path] = findWrappingElement(editor, ["heading", "code-block"]) ?? [null, null];
            if (path != null && editor.isEdge(editor.selection.anchor, path)) {
                editor.insertNode(createParagraphElement([createScriptureText("")]));
                event.preventDefault();
            }
        }
        if (inVoid) {
            editor.insertNode(createParagraphElement([createScriptureText("")]));
            event.preventDefault();
        }

        if (!event.defaultPrevented) {
            const [node] = editor.node(editor.selection.anchor);
            if (isScriptureText(node)) {
                const {offset} = editor.selection.anchor;
                let m = node.text.substring(0, offset).match(/\s*$/);
                if (m) {
                    for (let i = 0; i < m[0].length; i++) {
                        editor.deleteBackward("character");
                    }
                }
                m = node.text.substring(offset).match(/^\s*/);
                if (m) {
                    for (let i = 0; i < m[0].length; i++) {
                        editor.deleteForward("character");
                    }
                }
            }
            editor.insertBreak();
            event.preventDefault();
        }
    }

    const onSoftEnter = (event: React.KeyboardEvent) => {
        if (inVoid && editor.selection != null && Range.isCollapsed(editor.selection)) {
            const parent = Path.parent(editor.selection.anchor.path);
            editor.insertNode(createParagraphElement([createScriptureText("")]), {at: parent});
            event.preventDefault();
        } else {
            editor.insertText("\n");
            event.preventDefault();
        }
    }

    const isDoubleLinefeed = (): boolean => {
        if (editor.selection != null && Range.isCollapsed(editor.selection)) {
            if (isSelectionInElement(editor, ["code-block", "list-item"])) {
                return false;
            }
            const [node] = editor.node(editor.selection.anchor);
            if (isScriptureText(node) && node.text[editor.selection.anchor.offset - 1] === "\n") {
                return true;
            }
        }
        return false;
    }

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (onSubmit != null && isSubmitKey(event)) {
            onSubmit();
            event.preventDefault();
            return;
        }

        if (event.key === "Enter" || event.key === " ") {
            if (smileysEnabled) {
                setTimeout(() => scriptureReplaceSmileys(editor));
            }
            if (editor.selection != null && Range.isCollapsed(editor.selection)) {
                const point = editor.selection.anchor;
                setTimeout(() => scriptureReplaceUrl(editor, point));
            }
        }
        if (isHardEnter(event) && editor.selection != null && Range.isCollapsed(editor.selection)) {
            onHardEnter(event);
        }
        if (isSoftEnter(event)) {
            if (isDoubleLinefeed()) {
                onHardEnter(event);
            } else {
                onSoftEnter(event);
            }
        }

        if (event.code === "Space") {
            if (inFormula) {
                formatFormula();
                event.preventDefault();
            }
            if (inImageEmbedded || inImageAttached) {
                formatImage();
                event.preventDefault();
            }
        }

        if (handleHotKeys(event)) {
            event.preventDefault();
        }

        if (textArea.current != null) {
            const selection = window.getSelection();
            if (selection?.rangeCount) {
                const range = selection.getRangeAt(0).cloneRange();
                range.collapse(true);
                const bottom = range.getBoundingClientRect().bottom - textArea.current.getBoundingClientRect().top;
                if (bottom > textArea.current.clientHeight) {
                    textArea.current.scrollTop += bottom - textArea.current.clientHeight + 8;
                }
            }
        }
    };

    const onCommentQuote = useCallback((event: UiEventCommentQuote) => {
        const {html, ownerName, ownerFullName} = event.detail;

        let insertHtml = "";
        if (ownerName) {
            const name = formatFullName(ownerName, ownerFullName);
            const mention = `<a data-nodename="${htmlEntities(ownerName)}">${htmlEntities(name)}</a>`;
            if (html) {
                insertHtml = `<p>${mention}:</p><blockquote>${html}</blockquote>`;
            } else {
                insertHtml = mention;
            }
        } else {
            if (html) {
                insertHtml = `<blockquote>${html}</blockquote>`;
            }
        }

        if (insertHtml) {
            editor.insertFragment([
                ...safeImportScripture(insertHtml),
                createParagraphElement([createScriptureText("")])
            ]);
        }

        focus();
    }, [editor, focus]);

    useEffect(() => {
        if (commentQuote) {
            // @ts-ignore
            document.addEventListener(UI_EVENT_COMMENT_QUOTE, onCommentQuote);
            return () => {
                // @ts-ignore
                document.removeEventListener(UI_EVENT_COMMENT_QUOTE, onCommentQuote);
            }
        }
    }, [commentQuote, onCommentQuote]);

    const onOpenMention = useCallback((event: UiEventOpenMention) => {
        formatMention(true);
    }, [formatMention]);

    useEffect(() => {
        // @ts-ignore
        document.addEventListener(UI_EVENT_OPEN_MENTION, onOpenMention);
        return () => {
            // @ts-ignore
            document.removeEventListener(UI_EVENT_OPEN_MENTION, onOpenMention);
        }
    }, [onOpenMention]);

    const onMediaCompressed = useCallback((event: UiEventMediaCompressed) => {
        replaceMedia(event.detail.originalMediaId, event.detail.originalMediaHash, event.detail.media);
    }, [replaceMedia]);

    useEffect(() => {
        // @ts-ignore
        document.addEventListener(UI_EVENT_MEDIA_COMPRESSED, onMediaCompressed);
        return () => {
            // @ts-ignore
            document.removeEventListener(UI_EVENT_MEDIA_COMPRESSED, onMediaCompressed);
        }
    }, [onMediaCompressed]);

    return (
        <Editable
            {...dropzoneProps}
            id={name}
            style={{
                minHeight: minHeight ?? (rows != null ? `${Math.ceil(rows * 18) / 10}em` : undefined),
                maxHeight: maxHeight ?? "calc(100vh - 26rem)"
            }}
            placeholder={placeholder}
            readOnly={disabled}
            autoFocus={autoFocus}
            renderElement={VisualRenderElement}
            renderLeaf={VisualRenderLeaf}
            onKeyDown={onKeyDown}
            onBlur={onBlur}
            scrollSelectionIntoView={() => {}}
        />
    );
}
