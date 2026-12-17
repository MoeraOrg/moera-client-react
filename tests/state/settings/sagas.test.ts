import { CLIENT_SETTINGS_PREFIX, Node } from "api";
import { ActionContext } from "state/action-types";
import {
    settingsClientValuesLoaded,
    settingsGoToTab,
    settingsNodeConflict,
    settingsNodeMetaLoaded,
    settingsNodeValuesLoaded,
    SettingsAnyAction,
    settingsUpdate,
    settingsUpdateSucceeded
} from "state/settings/actions";
import reducer from "state/settings/reducer";
import sagas from "state/settings/sagas";
import { SettingsState } from "state/settings/state";
import { ClientState } from "state/state";
import { dispatch, select } from "state/store-sagas";
import * as Browser from "ui/browser";
import { REL_HOME } from "util/rel-node-name";

jest.mock("api", () => ({
    CLIENT_SETTINGS_PREFIX: jest.requireActual("api/settings").PREFIX,
    clientSettingsBuildMetaMap: jest.requireActual("api/settings").buildMetaMap,
    SettingTypes: jest.requireActual("api/setting-types"),
    Node: {updateSettings: jest.fn()}
}));
jest.mock("i18next", () => ({language: "ru"}));
jest.mock("i18n", () => ({findPreferredLanguage: () => "ru"}));
jest.mock("storage", () => ({Storage: {storeSettings: jest.fn()}}));
jest.mock("state/store-sagas", () => ({dispatch: jest.fn(), select: jest.fn()}));
jest.mock("state/home/selectors", () => ({isConnectedToHome: () => true}));
jest.mock("state/node/selectors", () => ({}));
jest.mock("ui/browser", () => ({isDevMode: () => false, changeLanguage: jest.fn()}));

const language = CLIENT_SETTINGS_PREFIX + "language";
let settings: SettingsState;

beforeEach(() => {
    settings = reducer(undefined, settingsGoToTab("node"));
    settings = reducer(settings, settingsNodeMetaLoaded([
        {name: "email.language", type: "string", title: "Language of e-mails", defaultValue: "en"}
    ]));
    settings = reducer(settings, settingsNodeValuesLoaded([{name: "email.language", value: "en"}]));
    settings = reducer(settings, settingsClientValuesLoaded([], false));
    (select as jest.Mock).mockImplementation((selector: (state: ClientState) => unknown) =>
        selector({settings} as ClientState)
    );
    jest.mocked(dispatch).mockImplementation(action => {
        settings = reducer(settings, action);
    });
});

async function run(action: SettingsAnyAction) {
    settings = reducer(settings, action);
    const handler = sagas.find(entry => entry.action === action.type);
    await handler?.saga({...action, context: {} as ActionContext});
}

test("reloading the blog after a remote language change does not start a competing save", async () => {
    settings = reducer(settings, settingsNodeConflict());
    await run(settingsNodeValuesLoaded([{name: "email.language", value: "he"}]));

    expect(settings.updating).toBe(false);
    expect(settings.node.conflict).toBe(true);
    expect(settings.node.values.get("email.language")).toBe("he");
});

test("loading the interface language applies it locally without saving the email language", async () => {
    await run(settingsClientValuesLoaded([{name: language, value: "pl"}], false));

    expect(Browser.changeLanguage).toHaveBeenCalledWith("pl");
    expect(settings.updating).toBe(false);
});

test("saving a separate email language does not trigger another save", async () => {
    await run(settingsUpdateSucceeded([{name: "email.language", value: "uk"}], undefined));

    expect(settings.updating).toBe(false);
    expect(settings.node.values.get("email.language")).toBe("uk");
});

test("submitting the unchanged default interface language leaves the email language alone", async () => {
    await run(settingsUpdate([{name: language, value: "auto"}]));

    expect(settings.node.values.get("email.language")).toBe("en");
    expect(Node.updateSettings).toHaveBeenCalledWith(expect.anything(), REL_HOME, [{name: language, value: "auto"}]);
});

test("an explicit email language takes precedence over the interface language", async () => {
    await run(settingsUpdate([{name: language, value: "pl"}, {name: "email.language", value: "uk"}]));

    expect(settings.node.values.get("email.language")).toBe("uk");
});

test.each([["pl", "pl"], ["auto", "ru"]])(
    "changing the interface language to %s saves the email language in the same request", async (value, email) => {
        settings = reducer(settings, settingsClientValuesLoaded([{name: language, value: "en"}], false));
        await run(settingsUpdate([{name: language, value}]));

        expect(Node.updateSettings).toHaveBeenCalledWith(expect.anything(), REL_HOME, [
            {name: language, value}, {name: "email.language", value: email}
        ]);
        expect(settings.node.values.get("email.language")).toBe(email);
    }
);
