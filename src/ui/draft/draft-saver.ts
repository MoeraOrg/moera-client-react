import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useFormikContext } from 'formik';
import deepEqual from 'react-fast-compare';

import { ClientState } from "state/state";
import { useThrottle } from "ui/hook";
import { newIdempotencyKey } from "util/ui";

interface DraftValues {
    idempotencyKey: string;
}

function sameDraftValues(a: DraftValues, b: DraftValues): boolean {
    return a === b || deepEqual({...a, idempotencyKey: b.idempotencyKey}, b);
}

interface Props<Text, Values> {
    toText: (values: Values) => Text | null;
    isChanged: (text: Text) => boolean;
    save: (text: Text, values: Values) => void;
    drop: () => void;
    savingDraftSelector: (state: ClientState) => boolean;
    savedDraftSelector: (state: ClientState) => boolean;
}

export interface DraftSavingState {
    unsaved: boolean;
    saving: boolean;
    saved: boolean;
}

export function useDraftSaver<Text, Values extends DraftValues>({
    toText, isChanged, save, drop, savingDraftSelector, savedDraftSelector
}: Props<Text, Values>): DraftSavingState {
    const savingDraft = useSelector(savingDraftSelector);
    const savedDraft = useSelector(savedDraftSelector);

    const {status, setStatus, values, initialValues, setFieldValue} = useFormikContext<Values>();
    const submittedText = useRef<Text | null | undefined>(undefined);
    const [savedValues, setSavedValues] = useState<Values>(initialValues);
    const unsavedValues = useThrottle(initialValues, values, 1500, 5000);
    const savingValues = useRef<Values | null>(null);

    // Rotate the used key on the first edit, even if the draft timer has not fired yet.
    useLayoutEffect(() => {
        if (status !== "submitted") {
            submittedText.current = undefined;
        } else if (submittedText.current === undefined) {
            submittedText.current = toText(values);
        } else if (!deepEqual(submittedText.current, toText(values))) {
            void setFieldValue("idempotencyKey", newIdempotencyKey(), false);
            setStatus(undefined);
        }
    }, [values, toText, status, setStatus, setFieldValue]);

    useEffect(() => setSavedValues(initialValues), [initialValues]);

    useEffect(() => {
        if (savingDraft) {
            return;
        }
        if (status === "submitted" || sameDraftValues(unsavedValues, savedValues)) {
            setSavedValues(unsavedValues);
            return;
        }
        const thisText = toText(unsavedValues);
        if (thisText == null) {
            setSavedValues(unsavedValues);
            return;
        }
        if (isChanged(thisText)) {
            save(thisText, unsavedValues);
        } else {
            drop();
        }
        savingValues.current = unsavedValues;
    }, [drop, isChanged, save, savedValues, savingDraft, status, toText, unsavedValues]);

    useEffect(() => {
        if (savedDraft && !savingDraft && savingValues.current != null) {
            setSavedValues(savingValues.current);
        }
    }, [savedDraft, savingDraft]);

    const unsavedChanges = useMemo(() => !sameDraftValues(values, savedValues), [savedValues, values]);

    return {
        unsaved: unsavedChanges,
        saving: savingDraft,
        saved: savedDraft
    };
}
