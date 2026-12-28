import type { PropsWithChildren } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import PostingCompose from "ui/compose/PostingCompose";
import { useIsTinyScreen } from "ui/hook";

jest.mock("react-redux", () => ({
    useSelector: (selector: (state: unknown) => unknown) => selector({compose: {mode: "embedded", ready: true}})
}));
jest.mock("react-i18next", () => ({useTranslation: () => ({t: (key: string) => key})}));
jest.mock("state/home/selectors", () => ({
    getHomeOwnerName: () => "alice_0", getHomeOwnerFullName: () => null, getHomeOwnerSourceUri: () => null,
    getHomeOwnerGender: () => null, getHomeOwnerAvatar: () => null
}));
jest.mock("state/node/selectors", () => ({
    getNodeFeatures: () => null, getOwnerName: () => "alice_0", isAtHomeNode: () => true
}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/browser", () => ({}));
jest.mock("ui/hook", () => ({useDispatcher: jest.fn, useIsTinyScreen: jest.fn()}));
jest.mock("ui/control", () => ({
    ...jest.requireActual("ui/control/Only"),
    Button: "button",
    Principal: ({value}: {value: string}) => <span className="principal">{value}</span>
}));
jest.mock("ui/control/field", () => ({AvatarField: () => null, PrincipalField: () => <select/>}));
jest.mock("ui/control/richtexteditor", () => ({
    RichTextField: ({children}: PropsWithChildren) => <div className="rich-text-editor">{children}</div>
}));
jest.mock("ui/nodename/NodeName", () => () => null);
jest.mock("ui/compose/posting-compose", () => ({
    postingComposeLogic: {mapPropsToValues: () => ({}), handleSubmit: jest.fn()},
    areValuesEmpty: () => true
}));
jest.mock("ui/compose/drafts/ComposeDrafts", () => () => <div className="drafts"/>);
jest.mock("ui/compose/ComposeSubmitButton", () => () => <button type="submit"/>);
jest.mock("ui/compose/ComposePreviewDialog", () => () => null);

describe.each(["desktop", "mobile"])("PostingCompose on %s", screen => {
    beforeEach(() => {
        jest.mocked(useIsTinyScreen).mockReturnValue(screen === "mobile");
    });

    test("shows a forced audience without offering a choice", () => {
        const container = document.createElement("div");
        container.innerHTML = renderToStaticMarkup(<PostingCompose feedNames={["timeline"]} viewPrincipal="signed"/>);
        expect(container.querySelector(".info .principal")?.textContent).toBe("signed");
        expect(container.querySelector(".info select")).toBeNull();
    });

    test.each([
        {},
        {hideInfo: true},
        {hideAdvancedOptions: true},
        {hideInfo: true, hideAdvancedOptions: true}
    ])("controls author information and advanced options independently with %j", options => {
        const container = document.createElement("div");
        container.innerHTML = renderToStaticMarkup(<PostingCompose feedNames={["favorites"]} {...options}/>);

        expect(container.querySelector(".info-line .info") != null).toBe(!options.hideInfo);
        expect(container.querySelector(".info select") != null).toBe(!options.hideInfo);
        expect(container.querySelector(".compose-features-button") != null).toBe(!options.hideAdvancedOptions);
        expect(container.querySelectorAll(".drafts")).toHaveLength(1);
        const drafts = screen === "mobile" ? ".rich-text-editor .drafts" : ".info-line .drafts";
        expect(container.querySelector(drafts)).not.toBeNull();
        expect(container.querySelector('button[type="submit"]')).not.toBeNull();
    });
});
