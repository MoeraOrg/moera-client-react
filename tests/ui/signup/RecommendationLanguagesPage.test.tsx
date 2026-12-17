import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import { Node } from "api";
import { buildMetaMap, PREFIX } from "api/settings";
import { locationBuild, LocationInfo, locationTransform } from "location";
import { ClientAction } from "state/action";
import signUpReducer from "state/signup/reducer";
import signUpSagas from "state/signup/sagas";
import { ClientState } from "state/state";
import RecommendationLanguagesPage from "ui/signup/RecommendationLanguagesPage";
import { REL_HOME } from "util/rel-node-name";

const mockDispatch = jest.fn();
let mockState: ClientState;
let mockLanguage: string;

jest.mock("api", () => ({
    CLIENT_SETTINGS_PREFIX: jest.requireActual("api/settings").PREFIX,
    Node: {populateFeeds: jest.fn()}
}));
jest.mock("storage", () => ({}));
jest.mock("i18n", () => ({}));
jest.mock("ui/browser", () => ({isDevMode: () => false}));
jest.mock("util/media-images", () => ({}));
jest.mock('react-redux', () => ({useSelector: (selector: (state: ClientState) => unknown) => selector(mockState)}));
jest.mock('react-i18next', () => ({
    useTranslation: () => ({t: (key: string) => key, i18n: {resolvedLanguage: mockLanguage}})
}));
jest.mock('i18next', () => ({t: (key: string) => key}));
jest.mock("state/store-sagas", () => ({dispatch: (action: unknown) => mockDispatch(action)}));
jest.mock("ui/hook", () => ({useIsTinyScreen: () => false}));
jest.mock("ui/mainmenu/GlobalTitle", () => () => null);
jest.mock("ui/mainmenu/GlobalBottom", () => () => null);
jest.mock("ui/control", () => ({
    LoadingInline: () => null,
    ...jest.requireActual("ui/control/Button"),
    ...jest.requireActual("ui/control/Checkbox"),
    ...jest.requireActual("ui/control/FormGroup"),
    ...jest.requireActual("ui/control/Label"),
    ...jest.requireActual("ui/control/LabelButton"),
    ...jest.requireActual("ui/control/Wrapper")
}));
jest.mock("ui/control/field", () => jest.requireActual("ui/control/field/CheckboxField"));
jest.mock("ui/control/field/SetDefaultButton", () => () => null);
jest.mock("ui/material-symbols", () => ({Icon: () => null}));

const languages = buildMetaMap().get(PREFIX + "language")!.modifiers!.items!.filter(item => item.value !== "auto");
const populate = signUpSagas.find(entry => entry.action === "SIGN_UP_POPULATE_FEEDS")!.saga;

describe("recommendation languages", () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));
    afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

    beforeEach(() => {
        mockLanguage = "ru";
        mockState = {
            node: {root: {api: "https://example.com/moera/api"}},
            lightbox: {show: false},
            settings: {client: {meta: buildMetaMap()}},
            signUp: {processing: false},
            navigation: {page: "recommendation-languages"}
        } as ClientState;
        mockDispatch.mockImplementation((action: ClientAction) => {
            mockState.signUp = signUpReducer(mockState.signUp, action);
        });
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    function checked() {
        return Array.from(container.querySelectorAll<HTMLInputElement>("input:checked"), input => input.value);
    }

    test.each(languages.map(item => item.value))("offers the interface languages and selects English and %s", language => {
        mockLanguage = language;
        container.dir = language === "he" ? "rtl" : "ltr";
        act(() => root.render(<RecommendationLanguagesPage/>));
        const title = container.querySelector("main .title")!;
        expect(title.textContent).toBe("recommendation-languages-title");
        expect(container.querySelector("main form")?.getAttribute("aria-labelledby")).toBe(title.id);
        expect(container.querySelector("main p")).toBeNull();
        expect(Array.from(container.querySelectorAll("label"), label => label.textContent))
            .toEqual(languages.map(item => item.title));
        expect(container.querySelector('input[value="auto"]')).toBeNull();
        expect(checked()).toEqual(language === "en" ? ["en"] : ["en", language]);
    });

    test("updates the defaults when the interface language loads", () => {
        mockLanguage = "en";
        act(() => root.render(<RecommendationLanguagesPage/>));
        mockLanguage = "pl";
        act(() => root.render(<RecommendationLanguagesPage/>));
        expect(checked()).toEqual(["en", "pl"]);
    });

    test("lets the server choose English when all languages are unchecked", async () => {
        act(() => root.render(<RecommendationLanguagesPage/>));
        for (const input of container.querySelectorAll<HTMLInputElement>("input:checked")) {
            await act(async () => input.click());
        }
        expect(checked()).toEqual([]);
        await act(async () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());

        const [action] = mockDispatch.mock.calls[0];
        await populate(action);
        expect(Node.populateFeeds).toHaveBeenCalledWith(action, REL_HOME, {languages: []});
    });

    test("sends the selected codes to the home node before opening popular blogs", async () => {
        act(() => root.render(<RecommendationLanguagesPage/>));
        await act(async () => container.querySelector<HTMLInputElement>('input[value="en"]')!.click());
        await act(async () => container.querySelector<HTMLLabelElement>('label[for="accepted_uk"]')!.click());
        await act(async () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());

        expect(mockDispatch).toHaveBeenCalledTimes(1);
        const [action] = mockDispatch.mock.calls[0];
        expect(action.type).toBe("SIGN_UP_POPULATE_FEEDS");
        expect(mockState.signUp.processing).toBe(true);
        await populate(action);
        expect(Node.populateFeeds).toHaveBeenCalledWith(action, REL_HOME, {languages: ["ru", "uk"]});
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({type: "SIGN_UP_POPULATE_FEEDS_SUCCEEDED"}));
        expect(mockState.signUp.processing).toBe(false);
        const jump = mockDispatch.mock.calls.find(([signal]) => signal.type === "JUMP_NEAR")?.[0];
        expect(jump).toBeDefined();
        const {path, query, hash} = jump.payload;
        const people = LocationInfo.fromUrl(path, query, hash);
        const languages = locationBuild(mockState, new LocationInfo());
        expect(languages.toUrl()).toBe("/recommendation-languages");
        expect(languages.title).toBe("recommendation-languages-title");
        expect(people.toUrl()).toBe("/start-reading");
        expect(locationTransform(languages, people)[0]).toMatchObject({payload: {page: "start-reading"}});
        expect(locationTransform(people, languages)[0]).toMatchObject({payload: {page: "recommendation-languages"}});
    });

    test("shows the language choices while node metadata is loading", () => {
        mockState.settings.node = {meta: new Map(), loadingMeta: true} as ClientState["settings"]["node"];
        act(() => root.render(<RecommendationLanguagesPage/>));
        expect(checked()).toEqual(["en", "ru"]);
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    test("keeps the language selection available for retry after a failed request", async () => {
        const error = new Error("Request failed");
        jest.mocked(Node.populateFeeds).mockRejectedValueOnce(error);
        act(() => root.render(<RecommendationLanguagesPage/>));
        await act(async () => container.querySelector<HTMLInputElement>('input[value="en"]')!.click());
        await act(async () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
        const [action] = mockDispatch.mock.calls[0];
        act(() => root.render(<RecommendationLanguagesPage/>));
        expect(container.querySelector("input:enabled")).toBeNull();
        expect(container.querySelector('button[type="submit"]:disabled')).not.toBeNull();
        await populate(action);
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({type: "SIGN_UP_POPULATE_FEEDS_FAILED"}));
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN", payload: {e: error}}));
        expect(mockDispatch).not.toHaveBeenCalledWith(expect.objectContaining({type: "JUMP_NEAR"}));
        act(() => root.render(<RecommendationLanguagesPage/>));
        expect(container.querySelector("input:disabled")).toBeNull();
        expect(container.querySelector('button[type="submit"]:enabled')).not.toBeNull();
        expect(checked()).toEqual(["ru"]);
    });
});
