import { applyMiddleware, legacy_createStore } from 'redux';

import { Node, NodeApiError } from "api";
import { ClientAction } from "state/action";
import { ActionContext } from "state/action-types";
import { disconnectedFromHome } from "state/home/actions";
import homeReducer from "state/home/reducer";
import homeTriggers from "state/home/triggers";
import { nodeSettingsLoaded } from "state/init-barriers";
import { nodeCardPrepare, nodeCardsRefresh } from "state/nodecards/actions";
import reducer from "state/nodecards/reducer";
import sagas from "state/nodecards/sagas";
import { NodeCardsState } from "state/nodecards/state";
import { collectSagas, invokeSaga } from "state/saga";
import {
    settingsNodeMetaLoad,
    settingsNodeMetaLoaded,
    settingsNodeMetaLoadFailed,
    settingsNodeValuesLoad,
    settingsNodeValuesLoaded,
    settingsNodeValuesLoadFailed
} from "state/settings/actions";
import settingsReducer from "state/settings/reducer";
import { ClientState } from "state/state";
import { createStoreMiddleware } from "state/store-middleware";
import { barrier, dispatch, select } from "state/store-sagas";
import { collectTriggers } from "state/trigger";

jest.mock("api", () => ({
    ...jest.requireActual("api/error"),
    clientSettingsBuildMetaMap: () => new Map(),
    Node: {getNodeStatusInRecommendations: jest.fn()},
    NodeName: jest.requireActual("api/node-name").NodeName,
    SettingTypes: jest.requireActual("api/setting-types")
}));
jest.mock("state/store-sagas", () => ({barrier: jest.fn(), dispatch: jest.fn(), select: jest.fn()}));
jest.mock("ui/browser", () => ({}));
jest.mock("util/html", () => ({}));

const context = {homeOwnerName: "reader_0", searchName: "search_0"} as ActionContext;
const sourceName = "recommendations_0";
const nodeName = "author_2";
const sourceMeta = {name: "recommendations.source", type: "string" as const, title: "Source", defaultValue: "search_0"};
const sourceSetting = {name: sourceMeta.name, value: sourceName};
const handlers = collectSagas(sagas);
const getStatus = jest.mocked(Node.getNodeStatusInRecommendations);
const dispatched = jest.mocked(dispatch);
const selected = select as jest.Mock;
const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));
let nodeCards: NodeCardsState;

function createSettingsStore(connected = true) {
    const location = "https://reader.example";
    const initial = {
        node: {introduced: true},
        home: {introduced: true, root: {location}, owner: {name: connected ? context.homeOwnerName : null}},
        tokens: connected ? {[location]: {token: "token", permissions: []}} : {}
    } as unknown as ClientState;
    const middleware = createStoreMiddleware(collectTriggers(homeTriggers), new Map());
    const store = legacy_createStore((state: ClientState = initial, action: ClientAction) => ({
        ...state,
        home: homeReducer(state.home, {...action, context}),
        settings: settingsReducer(state.settings, action)
    }), applyMiddleware(middleware));
    jest.mocked(barrier).mockImplementation((actions, condition = true, timeoutMs) =>
        middleware.barrier(Array.isArray(actions) ? actions : [actions], condition, timeoutMs)
    );
    selected.mockImplementation((selector?: (state: ClientState) => unknown) => {
        const state = {...store.getState(), nodeCards};
        return selector ? selector(state) : state;
    });
    return store.dispatch;
}

function startSettingsLoad(connected = true) {
    const send = createSettingsStore(connected);
    send(settingsNodeMetaLoad());
    send(settingsNodeValuesLoad());
    return send;
}

beforeEach(() => {
    nodeCards = {cards: {}};
    const send = startSettingsLoad();
    send(settingsNodeMetaLoaded([sourceMeta]));
    send(settingsNodeValuesLoaded([sourceSetting]));
    dispatched.mockImplementation((signal: ClientAction) => {
        nodeCards = reducer(nodeCards, {...signal, context});
    });
});

async function prepare(name = nodeName, homeOwnerName = context.homeOwnerName) {
    dispatched.mockClear();
    await invokeSaga(handlers, {...nodeCardPrepare(name), context: {...context, homeOwnerName}});
    return dispatched.mock.calls.find(([signal]) => signal.type === "NODE_CARD_RECOMMENDATIONS_LOAD")?.[0];
}

test.each([true, false])("waits even before settings start loading (metadata first=%s)", async metaFirst => {
    const send = createSettingsStore();
    getStatus.mockResolvedValue({excluded: true});
    const action = {...(await prepare())!, context};
    const pending = invokeSaga(handlers, action);
    await tick();
    expect(barrier).toHaveBeenCalledTimes(1);
    expect(getStatus).not.toHaveBeenCalled();

    send(settingsNodeMetaLoad());
    send(settingsNodeValuesLoad());
    const meta = settingsNodeMetaLoaded([sourceMeta]);
    const values = settingsNodeValuesLoaded([sourceSetting]);
    send(metaFirst ? meta : values);
    await tick();
    expect(getStatus).not.toHaveBeenCalled();
    send(metaFirst ? values : meta);
    await pending;

    expect(getStatus).toHaveBeenCalledTimes(1);
    expect(getStatus).toHaveBeenCalledWith(action, sourceName, nodeName, ["not-found", "authentication.required"]);
    expect(nodeCards.cards[nodeName]?.recommendations.excluded).toBe(true);
});

test.each(["metadata", "values"])("allows a retry after node settings %s fail to load", async part => {
    const send = startSettingsLoad();
    const pending = invokeSaga(handlers, {...(await prepare())!, context});
    await tick();
    const meta = settingsNodeMetaLoaded([sourceMeta]);
    const values = settingsNodeValuesLoaded([sourceSetting]);
    send(part === "metadata" ? settingsNodeMetaLoadFailed() : settingsNodeValuesLoadFailed());
    await pending;

    expect(getStatus).not.toHaveBeenCalled();
    expect(nodeCards.cards[nodeName]?.recommendations).toEqual({loading: false, loaded: false, excluded: null});
    send(part === "metadata" ? values : meta);
    expect(await nodeSettingsLoaded()).toBe(false);

    send(part === "metadata" ? settingsNodeMetaLoad() : settingsNodeValuesLoad());
    getStatus.mockResolvedValue({excluded: true});
    const retry = invokeSaga(handlers, {...(await prepare())!, context});
    await tick();
    expect(getStatus).not.toHaveBeenCalled();
    send(part === "metadata" ? meta : values);
    await retry;
    expect(getStatus).toHaveBeenCalledTimes(1);
    expect(nodeCards.cards[nodeName]?.recommendations.excluded).toBe(true);
});

test("stops waiting for settings when the home node disconnects", async () => {
    const send = startSettingsLoad();
    const pending = nodeSettingsLoaded();
    send(disconnectedFromHome());
    expect(await pending).toBe(false);
});

test("does not wait for settings without a home connection", async () => {
    createSettingsStore(false);
    expect(await nodeSettingsLoaded()).toBe(false);
    expect(barrier).not.toHaveBeenCalled();
});

test("waits for a refresh and rejects stale settings if it fails", async () => {
    const send = startSettingsLoad();
    send(settingsNodeMetaLoaded([sourceMeta]));
    send(settingsNodeValuesLoaded([sourceSetting]));
    send(settingsNodeValuesLoad());
    const pending = nodeSettingsLoaded();
    expect(barrier).toHaveBeenCalledTimes(1);
    send(settingsNodeValuesLoadFailed());
    expect(await pending).toBe(false);
    expect(await nodeSettingsLoaded()).toBe(false);
});

test("does not query an empty recommendation source", async () => {
    const send = startSettingsLoad();
    send(settingsNodeMetaLoaded([sourceMeta]));
    send(settingsNodeValuesLoaded([{...sourceSetting, value: ""}]));
    await invokeSaga(handlers, {...(await prepare())!, context});

    expect(getStatus).not.toHaveBeenCalled();
    expect(dispatched).not.toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN"}));
    expect(await prepare()).toBeDefined();
});

test.each([true, false])("loads and caches the recommendation status (excluded=%s)", async excluded => {
    getStatus.mockResolvedValue({excluded});
    const load = await prepare();
    expect(nodeCards.cards[nodeName]?.recommendations).toEqual({loading: true, loaded: false, excluded: null});
    expect(await prepare()).toBeUndefined();

    const action = {...load!, context};
    await invokeSaga(handlers, action);

    expect(getStatus).toHaveBeenCalledWith(action, sourceName, nodeName, ["not-found", "authentication.required"]);
    expect(barrier).not.toHaveBeenCalled();
    expect(nodeCards.cards[nodeName]?.recommendations).toEqual({loading: false, loaded: true, excluded});
    expect(await prepare()).toBeUndefined();

    dispatch(nodeCardsRefresh());
    expect(await prepare()).toBeDefined();
});

test.each(["not-found", "authentication.required"])("allows a silent retry after %s", async code => {
    getStatus.mockRejectedValue(new NodeApiError(code, code));
    const load = await prepare();
    await invokeSaga(handlers, {...load!, context});

    expect(nodeCards.cards[nodeName]?.recommendations).toEqual({loading: false, loaded: false, excluded: null});
    expect(dispatched).not.toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN"}));
    expect(await prepare()).toBeDefined();
});

test("reports unexpected errors and clears the loading flag", async () => {
    const error = new Error("Recommendation service unavailable");
    getStatus.mockRejectedValue(error);
    const load = await prepare();
    await invokeSaga(handlers, {...load!, context});

    expect(nodeCards.cards[nodeName]?.recommendations.loading).toBe(false);
    expect(dispatched).toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN", payload: {e: error}}));
});

test.each([
    {name: nodeName, homeOwnerName: null},
    {name: "", homeOwnerName: "reader_0"},
    {name: "reader_0", homeOwnerName: "reader_0"}
])("sets excluded=false locally for name='$name' and homeOwnerName=$homeOwnerName", async ({name, homeOwnerName}) => {
    if (!homeOwnerName) {
        startSettingsLoad(false);
    }
    const load = await prepare(name, homeOwnerName);
    expect(load).toBeDefined();
    await invokeSaga(handlers, {...load!, context: {...context, homeOwnerName}});

    expect(getStatus).not.toHaveBeenCalled();
    expect(barrier).not.toHaveBeenCalled();
    expect(nodeCards.cards[name]?.recommendations).toEqual({loading: false, loaded: true, excluded: false});
    expect(await prepare(name, homeOwnerName)).toBeUndefined();
});

test("schedules a recommendation status load for a card identified by URL", async () => {
    expect(await prepare("https://example.org")).toBeDefined();
});
