import { isPermitted, isReceiverAdmin } from "state/node/selectors";
import { ClientState } from "state/state";

jest.mock("api", () => ({}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/browser", () => ({}));

function createState(homeName: string | null): ClientState {
    const home = "https://home.example";
    return {
        home: {owner: {name: homeName}, root: {location: home, api: home + "/moera/api"}},
        node: {root: {location: "https://remote.example", api: "https://remote.example/moera/api"}},
        tokens: {[home]: {token: "token", permissions: ["other"]}}
    } as unknown as ClientState;
}

test("checks the receiver for a picked posting and the author for an original", () => {
    const state = createState("alice_0");
    const original = {ownerName: "alice_0"};
    const copy = {...original, receiverName: "bob_0"};
    expect(isPermitted("edit", original, "owner", state)).toBe(true);
    expect(isPermitted("edit", copy, "owner", state)).toBe(false);
    expect(isReceiverAdmin(state, "alice_0")).toBe(true);
    expect(isReceiverAdmin(state, "bob_0")).toBe(false);
});

test("missing names do not identify the home node", () => {
    const state = createState(null);
    expect(isPermitted("edit", {ownerName: null}, "owner", state)).toBe(false);
    expect(isReceiverAdmin(state, null)).toBe(false);
    expect(isReceiverAdmin(state, "https://home.example")).toBe(true);
});
