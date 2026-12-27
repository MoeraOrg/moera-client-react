import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import composeRefs from '@seznam/compose-react-refs';
import { useTranslation } from 'react-i18next';

import { CLIENT_SETTINGS_PREFIX, SourceFormat } from "api";
import { ClientState } from "state/state";
import { settingsUpdate } from "state/settings/actions";
import { getSetting } from "state/settings/selectors";
import { useDispatcher } from "ui/hook";
import * as Browser from "ui/browser";
import { UI_EVENT_COMMENT_QUOTE, UiEventCommentQuote } from "ui/ui-events";
import { TextareaAutosize } from "ui/control";
import { scrollTextAreaCaretIntoView } from "ui/control/richtexteditor/caret";
import { useRichTextEditorCommands } from "ui/control/richtexteditor/rich-text-editor-commands-context";
import MarkdownPasteDialog, { RichTextPasteMode } from "ui/control/richtexteditor/markdown/MarkdownPasteDialog";
import { useEditorDropzone } from "ui/control/richtexteditor/media/editor-dropzone";
import { useStickerInput } from "ui/control/richtexteditor/media/rich-text-editor-media-context";
import { htmlToMarkdown } from "ui/control/richtexteditor/markdown/markdown-html";
import { extractUrls, replaceSmileys } from "util/text";
import { containsTags, safeImportHtml, strikeoutToHtml } from "util/html";
import { insertText } from "util/ui";
import { mentionName } from "util/markdown";
import { importQuirks } from "util/import-quirks";

const MENTION_START = /(^|[\s(])@$/;

export interface MarkdownAreaProps {
    name: string;
    value?: string;
    format: SourceFormat;
    rows?: number;
    minHeight?: string | null;
    maxHeight?: string | null;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
    autoComplete?: string;
    disabled?: boolean;
    smileysEnabled?: boolean;
    commentQuote?: boolean;
    submitKey?: string;
    onSubmit?: () => void;
    onChange?: (event: React.FormEvent) => void;
    onBlur?: (event: React.FocusEvent) => void;
    onUrls?: (urls: string[]) => void;
    ref?: React.Ref<HTMLTextAreaElement>;
}

export default function MarkdownArea(
    {
        name, value, format, className, autoFocus, autoComplete, minHeight, maxHeight, placeholder, rows = 3, disabled,
        smileysEnabled, commentQuote, submitKey, onSubmit, onChange, onBlur, onUrls,
        ref
    }: MarkdownAreaProps
) {
    const pasteRich = useSelector((state: ClientState) => getSetting(state, "rich-text-editor.paste-rich") as string);
    const dispatch = useDispatcher();
    const {focus, formatMention, handleHotKeys} = useRichTextEditorCommands();

    const textArea = useRef<HTMLTextAreaElement>(null);
    useEditorDropzone(textArea);
    useStickerInput(textArea);

    const sentenceInput = useRef<boolean>(false);
    const spaceInput = useRef<boolean>(false);
    const anyInput = useRef<boolean>(false);
    const anyDelete = useRef<boolean>(false);

    const [pasteDialogShow, setPasteDialogShow] = useState<boolean>(false);
    const [pasteText, setPasteText] = useState<string | null>(null);
    const [pasteHtml, setPasteHtml] = useState<string | null>(null);

    const {t} = useTranslation();

    useEffect(() => {
        const area = textArea.current;
        if (area == null) {
            return;
        }

        let scrollFrame: number | null = null;
        const onInput = (event: InputEvent) => {
            anyInput.current = event.inputType.startsWith("insert");
            spaceInput.current = event.inputType === "insertLineBreak"
                || (anyInput.current && event.data != null && event.data.match(/\s/) != null);

            sentenceInput.current = event.inputType.startsWith("insertFromPaste")
                || event.inputType === "insertLink"
                || event.inputType.startsWith("history")
                || spaceInput.current;
            anyDelete.current = event.inputType.startsWith("delete");

            // Wait for autosizing and any selection changes made by formatting commands.
            if (scrollFrame == null) {
                scrollFrame = requestAnimationFrame(() => {
                    scrollFrame = null;
                    scrollTextAreaCaretIntoView(area);
                });
            }
        };

        area.addEventListener("input", onInput);
        return () => {
            area.removeEventListener("input", onInput);
            if (scrollFrame != null) {
                cancelAnimationFrame(scrollFrame);
            }
        };
    }, []);

    const updateUrls = useCallback(() => {
        if (onUrls && textArea.current) {
            onUrls(extractUrls(textArea.current.value));
        }
    }, [onUrls]);

    const updateUrlsTimeout = useRef<number | NodeJS.Timeout | null>(null);

    const delayedUpdateUrls = () => {
        if (updateUrlsTimeout.current != null) {
            clearTimeout(updateUrlsTimeout.current);
        }
        updateUrlsTimeout.current = setTimeout(updateUrls, 1500);
    };

    const pasteRichText = useCallback((mode: RichTextPasteMode, text: string | null, html: string | null) => {
        if (textArea.current == null) {
            return;
        }

        if (mode === "none") {
            textArea.current.focus();
            return;
        }

        let content: string | null;
        if (mode === "html") {
            content = safeImportHtml(strikeoutToHtml(importQuirks(html)));
            if (format === "markdown") {
                content = htmlToMarkdown(content);
            }
        } else {
            content = text;
        }

        if (content != null) {
            insertText(textArea.current, content);
            textArea.current.dispatchEvent(new InputEvent("input", {
                data: content,
                inputType: "insertText",
                bubbles: true
            }));
            updateUrls();
        }
        textArea.current.focus();
    }, [format, updateUrls]);

    const onPaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
        if (event.defaultPrevented || !event.clipboardData || format === "plain-text" || pasteRich === "text") {
            return;
        }

        const html = event.clipboardData.getData("text/html");
        if (!html) {
            return;
        }
        const text = event.clipboardData.getData("text/plain");
        if (shouldPastePlainText(text, html)) {
            return;
        }
        event.preventDefault();

        if (pasteRich === "html" || shouldPasteHtml(html)) {
            pasteRichText("html", text, html);
        } else {
            setPasteDialogShow(true);
            setPasteText(text);
            setPasteHtml(html);
        }
    };

    const onCommentQuote = useCallback((event: UiEventCommentQuote) => {
        const {html, ownerName, ownerFullName} = event.detail;

        if (textArea.current == null) {
            return;
        }

        const text = htmlToMarkdown(html);
        if (ownerName) {
            const mention = mentionName(ownerName, ownerFullName);
            if (text) {
                insertText(textArea.current, `${mention}:\n>>>\n${text}\n>>>\n`);
            } else {
                insertText(textArea.current, `${mention} `);
            }
        } else {
            if (text) {
                insertText(textArea.current, `>>>\n${text}\n>>>\n`);
            }
        }

        focus();
    }, [focus]);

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

    useEffect(() => {
        if (!disabled && autoFocus && textArea.current) {
            textArea.current.focus();
        }
    }, [disabled, autoFocus]);

    const onChangeHandler = (event: React.FormEvent) => {
        const textArea = event.target as HTMLTextAreaElement;
        const start = textArea.selectionStart;
        const value = textArea.value.substring(0, start) + "\u001a" + textArea.value.substring(start);
        if (smileysEnabled && spaceInput.current) {
            const newValue = replaceSmileys(value, false);
            if (newValue !== value) {
                const newStart = newValue.indexOf("\u001a");
                textArea.value = newValue.replace("\u001a", "");
                textArea.selectionStart = newStart;
                textArea.selectionEnd = newStart;
            }
        }
        if (onUrls) {
            if (sentenceInput.current) {
                updateUrls();
            } else if (anyDelete.current) {
                delayedUpdateUrls();
            }
        }
        if (anyInput.current && value.length >= start && MENTION_START.test(value.substring(0, start))) {
            formatMention(true);
        }
        if (onChange) {
            onChange(event);
        }
    }

    const onKeyDownHandler = (event: React.KeyboardEvent) => {
        if (handleHotKeys(event)) {
            event.preventDefault();
            return;
        }
        if (event.key === "Enter") {
            const submit = !Browser.isTouchScreen() && !event.shiftKey
                && ((submitKey === "enter" && !event.ctrlKey) || (submitKey === "ctrl-enter" && event.ctrlKey));
            if (submit) {
                onSubmit && onSubmit();
                event.preventDefault();
            } else if (event.ctrlKey || event.metaKey || event.altKey) {
                insertText(event.target as HTMLTextAreaElement, "\n");
                event.preventDefault();
            }
        }
    }

    const onPasteDialogSubmit = (mode: RichTextPasteMode, persist: boolean) => {
        setPasteDialogShow(false);
        if (persist) {
            dispatch(settingsUpdate([{
                name: CLIENT_SETTINGS_PREFIX + "rich-text-editor.paste-rich",
                value: mode
            }]))
        }
        pasteRichText(mode, pasteText, pasteHtml)
    }

    return (
        <>
            <TextareaAutosize
                ref={composeRefs(ref, textArea)}
                className={className}
                name={name}
                value={value}
                id={name}
                dir="auto"
                autoComplete={autoComplete}
                placeholder={placeholder ?? t("enter-text-here")}
                rows={rows}
                style={{
                    minHeight: minHeight ?? (rows != null ? `${Math.ceil(rows * 18) / 10}em` : undefined),
                    maxHeight: maxHeight ?? "calc(100vh - 26rem)"
                }}
                disabled={disabled}
                onKeyDown={onKeyDownHandler}
                onPaste={onPaste}
                onBlur={onBlur}
                onChange={onChangeHandler}
            />
            {pasteDialogShow && <MarkdownPasteDialog onSubmit={onPasteDialogSubmit}/>}
        </>
    );
}

function shouldPastePlainText(text: string, html: string): boolean {
    if (containsTags(text, "none")) { // Plain text contains tags
        return true;
    }
    return !containsTags(html, "basic");
}

function shouldPasteHtml(html: string): boolean {
    return !containsTags(safeImportHtml(html), "all");
}
