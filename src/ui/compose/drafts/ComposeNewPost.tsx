import React from 'react';
import { useSelector } from 'react-redux';
import { useFormikContext } from 'formik';
import { useTranslation } from 'react-i18next';

import { composeDraftSelect } from "state/compose/actions";
import { getComposePostingId, getPostingFeatures } from "state/compose/selectors";
import { useDispatcher } from "ui/hook";
import { Icon, msAddBox } from "ui/material-symbols";
import { useRichTextEditorCommands } from "ui/control/richtexteditor/rich-text-editor-commands-context";
import { areValuesEmpty, PostingComposeValues } from "ui/compose/posting-compose";
import "./ComposeNewPost.css";

export default function ComposeNewPost() {
    const postingId = useSelector(getComposePostingId);
    const features = useSelector(getPostingFeatures);
    const dispatch = useDispatcher();
    const {values} = useFormikContext<PostingComposeValues>();
    const {focus} = useRichTextEditorCommands();
    const {t} = useTranslation();

    const onClick = () => {
        dispatch(composeDraftSelect(null));
        focus();
    }

    if (postingId != null || areValuesEmpty(values, features)) {
        return null;
    }
    return (
        <div className="dropdown-item new-post" onClick={onClick}>
            <div>
                <Icon icon={msAddBox}/>
                {t("new-post-item")}
            </div>
        </div>
    );
}
