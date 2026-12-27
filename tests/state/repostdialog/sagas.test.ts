import { Node } from "api";
import { ClientAction } from "state/action";
import { ActionContext } from "state/action-types";
import { repostPosting } from "state/repostdialog/actions";
import sagas from "state/repostdialog/sagas";
import { ClientState } from "state/state";
import { dispatch } from "state/store-sagas";
import { REL_HOME } from "util/rel-node-name";

jest.mock("i18next", () => ({t: (key: string) => key}));
jest.mock("api", () => ({Node: {republishPosting: jest.fn(), republishRemotePosting: jest.fn()}}));
jest.mock("state/store-sagas", () => ({
    dispatch: jest.fn(),
    select: (selector: (state: ClientState) => unknown) => selector(mockState)
}));
jest.mock("state/settings/selectors", () => ({getSetting: () => null}));
jest.mock("ui/browser", () => ({}));

const context = {homeOwnerName: "bob_0", homeOwnerNameOrUrl: "bob_0"} as ActionContext;
const mockState = {home: {owner: {name: context.homeOwnerName}}} as ClientState;
const republish = Node.republishRemotePosting as jest.Mock;
const republishLocal = Node.republishPosting as jest.Mock;
const dispatched = jest.mocked(dispatch);

describe("repost posting saga", () => {
    beforeEach(() => {
        republish.mockReset();
        republishLocal.mockReset();
        dispatched.mockReset();
    });

    test("publishes to the timeline and confirms the share after success", async () => {
        republish.mockResolvedValue({status: "OK"});
        const action = Object.assign(repostPosting("alice_0", "post-1", "private"), {context});

        await sagas[0].saga(action);

        expect(republish).toHaveBeenCalledWith(action, REL_HOME, "alice_0", "post-1", {
            remoteFeedName: "timeline",
            publications: [
                {feedName: "timeline", viewed: true, read: true, operations: {view: "private"}}
            ]
        });
        expect(republishLocal).not.toHaveBeenCalled();
        expect(dispatched.mock.calls.map(([signal]: [ClientAction]) => signal.type)).toEqual([
            "FLASH_BOX", "REPOST_POSTING_SUCCEEDED"
        ]);
        expect(dispatched.mock.calls[0][0]).toMatchObject({payload: {message: "you-shared-post"}});
    });

    test("uses the local republish endpoint for a posting on the home node", async () => {
        republishLocal.mockResolvedValue({status: "OK"});
        const action = Object.assign(repostPosting("bob_0", "post-1", "signed"), {context});

        await sagas[0].saga(action);

        expect(republishLocal).toHaveBeenCalledWith(action, REL_HOME, "post-1", {
            postingView: "signed",
            publications: [
                {feedName: "timeline", viewed: true, read: true}
            ]
        });
        expect(republish).not.toHaveBeenCalled();
        expect(dispatched.mock.calls.map(([signal]: [ClientAction]) => signal.type)).toEqual([
            "FLASH_BOX", "REPOST_POSTING_SUCCEEDED"
        ]);
    });

    test("reports the error and releases submission after failure", async () => {
        const error = new Error("offline");
        republish.mockRejectedValue(error);
        const action = Object.assign(repostPosting("alice_0", "post-1", "signed"), {context});

        await sagas[0].saga(action);

        expect(dispatched.mock.calls.map(([signal]: [ClientAction]) => signal.type)).toEqual([
            "REPOST_POSTING_FAILED", "ERROR_THROWN"
        ]);
        const failure = dispatched.mock.calls[1][0];
        expect(failure.type === "ERROR_THROWN" ? failure.payload.e : undefined).toBe(error);
    });
});
