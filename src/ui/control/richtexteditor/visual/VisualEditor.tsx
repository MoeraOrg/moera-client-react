import React, { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { createEditor, Descendant, Node } from 'slate';
import { ReactEditor, Slate, withReact } from 'slate-react';
import { withHistory } from 'slate-history';

import { ClientState } from "state/state";
import { getSetting } from "state/settings/selectors";
import { useIsTinyScreen, useManagedTimeout } from "ui/hook";
import VisualEditorCommands from "ui/control/richtexteditor/visual/VisualEditorCommands";
import RichTextEditorPanel, { RichTextEditorPanelMode } from "ui/control/richtexteditor/panel/RichTextEditorPanel";
import RichTextEditorShortPanel from "ui/control/richtexteditor/formatting-menu/RichTextEditorShortPanel";
import VisualTextArea, { VisualTextAreaProps } from "ui/control/richtexteditor/visual/VisualTextArea";
import { RichTextValue } from "ui/control/richtexteditor/rich-text-value";
import { isLinkElement, Scripture } from "ui/control/richtexteditor/visual/scripture";
import {
    isScriptureEmpty,
    scriptureExtractUrls,
    withScripture
} from "ui/control/richtexteditor/visual/scripture-editor";
import RichTextEditorDropzone from "ui/control/richtexteditor/media/RichTextEditorDropzone";
import { RelNodeName } from "util/rel-node-name";

export type VisualEditorProps = {
    value: RichTextValue;
    nodeName: RelNodeName | string;
    panelMode?: RichTextEditorPanelMode;
    noComplexBlocks?: boolean | null;
    noEmbeddedMedia?: boolean | null;
    noMedia?: boolean | null;
    noVideo?: boolean | null;
    onChange?: (value: Scripture) => void;
    submitKey?: string;
    onSubmit?: () => void;
    onUrls?: (urls: string[]) => void;
    children?: ReactNode;
} & VisualTextAreaProps;

export default function VisualEditor({
    name, value, nodeName, rows, minHeight, maxHeight, placeholder, autoFocus, disabled, smileysEnabled,
    commentQuote, panelMode = "float", noComplexBlocks, noEmbeddedMedia, noMedia, noVideo, onChange, submitKey,
    onSubmit, onUrls, onBlur, children
}: VisualEditorProps) {
    const removeTracking = useSelector((state: ClientState) =>
        getSetting(state, "rich-text-editor.links.remove-tracking") as boolean
    );
    const [editor] = useState(
        () => withScripture(withHistory(withReact(createEditor(), "x-scripture-fragment")), {removeTracking})
    );
    const scripture = useMemo(() => value.scripture, [value]);

    useEffect(() => {
        if (!disabled && autoFocus) {
            ReactEditor.focus(editor);
            if (editor.selection == null && editor.children != null) {
                editor.select(editor.start([]));
            }
        }
    }, [disabled, autoFocus, editor]);

    const updateUrlsTimeout = useManagedTimeout();

    const onScriptureChange = useCallback((content: Descendant[]) => {
        onChange?.(content as Scripture);
        if (!onUrls) {
            return;
        }

        const linkChanged = editor.operations.some(op =>
            (op.type === "insert_node" && isLinkElement(op.node))
            || (op.type === "set_node" && isLinkElement(Node.getIf(editor, op.path)))
        );
        if (linkChanged || editor.operations.some(op => op.type === "remove_node" || op.type === "remove_text")) {
            updateUrlsTimeout.set(
                () => onUrls(scriptureExtractUrls(editor.children as Scripture)), linkChanged ? 0 : 1500
            );
        }
    }, [editor, onChange, onUrls, updateUrlsTimeout]);

    const tinyScreen = useIsTinyScreen();
    const topPanel = panelMode === "float" && !tinyScreen;

    return (
        <Slate editor={editor} value={scripture} onValueChange={onScriptureChange}>
            <VisualEditorCommands
                noComplexBlocks={noComplexBlocks}
                noEmbeddedMedia={noEmbeddedMedia}
                noMedia={noMedia}
                noVideo={noVideo}
            >
                {topPanel &&
                    <RichTextEditorPanel/>
                }
                <VisualTextArea
                    name={name}
                    rows={rows}
                    minHeight={minHeight}
                    maxHeight={maxHeight}
                    placeholder={isScriptureEmpty(scripture) ? placeholder : undefined}
                    disabled={disabled}
                    smileysEnabled={smileysEnabled}
                    commentQuote={commentQuote}
                    autoFocus={autoFocus}
                    submitKey={submitKey}
                    onSubmit={onSubmit}
                    onBlur={onBlur}
                />
                {!topPanel && panelMode !== "none" ?
                    <RichTextEditorShortPanel children={children}/>
                :
                    children
                }
                {!noMedia &&
                    <RichTextEditorDropzone value={value} compact={panelMode === "none"} nodeName={nodeName}
                                            noEmbeddedMedia={noEmbeddedMedia}/>
                }
            </VisualEditorCommands>
        </Slate>
    );
}
