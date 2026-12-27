import { fetcher, FetcherOptions } from "api/fetcher";
import {
    createComment, createPosting, createRemoteComment, createRemotePosting, republishPosting, updatePosting
} from "api/node/api-sagas";
import { ClientState } from "state/state";

jest.mock("api", () => ({}));
jest.mock("api/fetcher", () => ({fetcher: jest.fn()}));
jest.mock("api/node/safe", () => ({validateSchema: async () => ({valid: true, data: {}})}));
jest.mock("state/store-sagas", () => ({
    select: (selector: (state: ClientState) => unknown) => selector(mockState),
    dispatch: () => {},
    barrier: async () => {}
}));
jest.mock("state/cartes/actions", () => ({cartesLoad: () => ({causedBy: () => ({})})}));
jest.mock("state/cartes/selectors", () => ({}));
jest.mock("state/error/actions", () => ({}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("state/messagebox/actions", () => ({}));
jest.mock("state/naming/sagas", () => ({}));
jest.mock("ui/browser", () => ({clientId: "client"}));
jest.mock("ui/hook", () => ({}));
jest.mock("util/misc", () => ({}));

const mockState = {
    node: {owner: {name: "reader_0"}},
    home: {owner: {name: null}, root: {location: null}}
} as unknown as ClientState;
const node = "https://home.example";
const text = {bodySrc: '{"text":"hello"}'};
const send = jest.mocked(fetcher);
const keys: (string | null)[] = [];

function respond(ok: boolean, json: () => Promise<unknown>): typeof fetcher {
    return async (_url: string, {headers}: FetcherOptions) => {
        keys.push(new Headers(headers).get("Idempotency-Key"));
        return {ok, json} as Response;
    };
}

beforeEach(() => {
    keys.length = 0;
    send.mockImplementation(respond(true, async () => ({})));
});

test.each([
    ["posting", () => createPosting(null, node, text, false, "token")],
    ["comment", () => createComment(null, node, "id", text, false, "token")],
    ["remote posting", () => createRemotePosting(null, node, "peer_0", text, false, "token")],
    ["remote comment", () => createRemoteComment(null, node, "peer_0", "id", text, false, "token")]
] as const)("%s reuses its key across retries and changes it on a new submission", async (
    _name: string, submit: () => Promise<unknown>
) => {
    send.mockImplementationOnce(respond(true, async () => JSON.parse("")))
        .mockImplementationOnce(respond(false, async () => ({errorCode: "carte.expired"})));

    await submit();
    await submit();

    expect(keys).toHaveLength(4);
    expect(keys[0]).toMatch(/^[A-Za-z0-9._~-]{1,128}$/);
    expect(keys.slice(1, 3)).toEqual([keys[0], keys[0]]);
    expect(keys[3]).toMatch(/^[A-Za-z0-9._~-]{1,128}$/);
    expect(keys[3]).not.toBe(keys[0]);
});

test("all four create methods forward the composer key across separate calls", async () => {
    const key = "composer-42";
    await createPosting(null, node, text, false, "token", key);
    await createPosting(null, node, text, false, "token", key);
    await createRemotePosting(null, node, "peer_0", text, false, "token", key);
    await createComment(null, node, "id", text, false, "token", key);
    await createRemoteComment(null, node, "peer_0", "id", text, false, "token", key);
    expect(keys).toEqual([key, key, key, key, key]);
});

test("editing and republishing omit the header", async () => {
    await updatePosting(null, node, "id", text, false, "token");
    await republishPosting(null, node, "id", {publications: []}, false, "token");
    expect(keys).toEqual([null, null]);
});
