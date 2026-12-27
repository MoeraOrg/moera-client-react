import { getNamingNameRoot } from "state/naming/selectors";
import { ClientState } from "state/state";
import { REL_CURRENT, REL_HOME, REL_SEARCH } from "util/rel-node-name";

jest.mock("api", () => ({}));
jest.mock("state/settings/selectors", () => ({getSetting: () => "search_0"}));
jest.mock("ui/browser", () => ({}));

const state = {
    home: {owner: {name: "bob_0"}, root: {location: "https://bob.example", page: "https://bob.example/moera"}},
    node: {owner: {name: "alice_0"}, root: {page: "https://alice.example/moera"}},
    naming: {names: {search_0: {loaded: true, nodeUri: "https://search.example/moera"}}}
} as unknown as ClientState;

test.each([REL_HOME, "bob_0"])("uses the home root without a naming cache entry for %s", nodeName => {
    expect(getNamingNameRoot(state, nodeName)).toBe("https://bob.example/moera");
});

test("uses the home root for an unregistered node identified by its URL", () => {
    const home = {...state.home, owner: {...state.home.owner, name: null}};
    expect(getNamingNameRoot({...state, home}, "https://bob.example")).toBe("https://bob.example/moera");
});

test("uses the current page or the naming cache for other nodes", () => {
    expect(getNamingNameRoot(state, REL_CURRENT)).toBe("https://alice.example/moera");
    expect(getNamingNameRoot(state, REL_SEARCH)).toBe("https://search.example/moera");
    expect(getNamingNameRoot(state, "unknown_0")).toBeNull();
});
