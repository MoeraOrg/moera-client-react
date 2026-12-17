import React from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Form, FormikBag, withFormik } from 'formik';

import { SettingValueChoice } from "api";
import { ClientState } from "state/state";
import { dispatch } from "state/store-sagas";
import { getSettingMeta } from "state/settings/selectors";
import { signUpPopulateFeeds } from "state/signup/actions";
import { Button } from "ui/control";
import { CheckboxField } from "ui/control/field";
import GlobalTitle from "ui/mainmenu/GlobalTitle";
import GlobalBottom from "ui/mainmenu/GlobalBottom";

interface OuterProps {
    languages: SettingValueChoice[];
    language: string;
}

interface Values {
    accepted: string[];
}

function RecommendationLanguagesPageInner({languages}: OuterProps) {
    const processing = useSelector((state: ClientState) => state.signUp.processing);
    const {t} = useTranslation();

    return (
        <>
            <GlobalTitle/>
            <main className="global-page">
                <div className="title text-start" id="recommendation-languages-title">
                    {t("recommendation-languages-title")}
                </div>
                <Form aria-labelledby="recommendation-languages-title">
                    {languages.map(({value, title}) =>
                        <CheckboxField<string[]>
                            key={value}
                            id={`accepted_${value}`}
                            name="accepted"
                            value={value}
                            title={<bdi>{title}</bdi>}
                            groupClassName="mb-0"
                            isChecked={selected => selected.includes(value)}
                            disabled={processing}
                        />
                    )}
                    <Button type="submit" variant="primary" className="mt-3 w-100" loading={processing}>
                        {t("continue")}
                    </Button>
                </Form>
            </main>
            <GlobalBottom/>
        </>
    );
}

const recommendationLanguagesPageLogic = {

    enableReinitialize: true,

    mapPropsToValues: ({languages, language}: OuterProps): Values => ({
        accepted: languages
            .filter(item => item.value === "en" || item.value === language)
            .map(item => item.value)
    }),

    handleSubmit(values: Values, formik: FormikBag<OuterProps, Values>): void {
        dispatch(signUpPopulateFeeds(values.accepted));
        formik.setSubmitting(false);
    }

};

const RecommendationLanguagesPageOuter = withFormik(recommendationLanguagesPageLogic)(RecommendationLanguagesPageInner);

export default function RecommendationLanguagesPage() {
    const items = useSelector((state: ClientState) => getSettingMeta(state, "language")?.modifiers?.items);
    const {i18n} = useTranslation();

    return (
        <RecommendationLanguagesPageOuter
            languages={items?.filter(item => item.value !== "auto") ?? []}
            language={i18n.resolvedLanguage ?? i18n.language}
        />
    );
}
