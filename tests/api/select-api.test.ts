import { HomeNotConnectedError } from "api";
import { selectApi } from "api/node/call";
import { getNodeUri } from "state/naming/sagas";
import { ClientState } from "state/state";
import { REL_CURRENT, REL_HOME, REL_SEARCH } from "util/rel-node-name";

jest.mock("api", () => jest.requireActual("api/error"));
jest.mock("api/fetcher", () => ({}));
jest.mock("api/node/safe", () => ({}));
jest.mock("state/naming/sagas", () => ({getNodeUri: jest.fn()}));
jest.mock("state/settings/selectors", () => ({getSetting: () => "search_0"}));
jest.mock("state/store-sagas", () => ({
    select: (selector: (state: ClientState) => unknown) => selector(mockState)
}));
jest.mock("ui/browser", () => ({}));

const home = "https://home.example";
const current = "https://current.example";
let mockState: ClientState;

beforeEach(() => {
    jest.clearAllMocks();
    mockState = {
        node: {owner: {name: "alice_0"}, root: {location: current, api: current + "/moera/api"}},
        home: {owner: {name: "bob_0"}, root: {location: home, api: home + "/moera/api"}},
        tokens: {[home]: {token: "token", permissions: []}}
    } as unknown as ClientState;
});

test.each([REL_HOME, "bob_0"])("uses the home API for %s", async nodeName => {
    await expect(selectApi(null, nodeName)).resolves.toMatchObject({rootLocation: home, rootApi: home + "/moera/api"});
    expect(getNodeUri).not.toHaveBeenCalled();
});

test("recognizes the home URL when the home node has no registered name", async () => {
    mockState.home.owner.name = null;
    await expect(selectApi(null, home)).resolves.toMatchObject({rootLocation: home, errorTitle: "Home access error"});
});

test.each([REL_CURRENT, REL_HOME, "bob_0"])("prefers the current node when it is also home (%s)", async nodeName => {
    mockState.node.owner.name = "bob_0";
    await expect(selectApi(null, nodeName)).resolves.toMatchObject({rootLocation: current});
});

test("looks up the search node when it is remote", async () => {
    jest.mocked(getNodeUri).mockResolvedValue("https://search.example/moera");
    await expect(selectApi(null, REL_SEARCH)).resolves.toMatchObject({rootApi: "https://search.example/moera/api"});
    expect(getNodeUri).toHaveBeenCalledWith(null, "search_0");
});

test("rejects an explicit home request when disconnected", async () => {
    mockState.home.owner.name = null;
    mockState.home.root.location = null;
    await expect(selectApi(null, REL_HOME)).rejects.toBeInstanceOf(HomeNotConnectedError);
});
