import { Node, PrivateMediaFileInfo } from "api";
import type { ActionContext } from "state/action-types";
import { mediaUpload } from "state/mediaupload/media-upload";
import { richTextEditorMediaUpload } from "state/richtexteditor/actions";
import sagas from "state/richtexteditor/sagas";
import { collectSagas, invokeSaga } from "state/saga";
import { ClientState } from "state/state";
import { dispatch } from "state/store-sagas";

jest.mock("mime", () => ({getExtension: jest.fn(), getType: jest.fn()}));
jest.mock("api", () => ({Node: {createMediaLease: jest.fn()}}));
jest.mock("state/mediaupload/media-upload", () => ({mediaUpload: jest.fn()}));
jest.mock("state/store-sagas", () => ({
    dispatch: jest.fn(),
    select: (selector: (state: ClientState) => unknown) => selector({home: {owner: {name: "alice_0"}}} as ClientState)
}));
jest.mock("state/settings/selectors", () => ({getSettingNode: () => 10000}));
jest.mock("ui/browser", () => ({}));
jest.mock("ui/control/richtexteditor", () => ({}));

test("reports a remote lease failure to both the uploading editor and the error dialog", async () => {
    const error = Error("Lease failed");
    jest.mocked(mediaUpload).mockResolvedValue({id: "uploaded"} as PrivateMediaFileInfo);
    jest.mocked(Node.createMediaLease).mockRejectedValue(error);
    const onSuccess = jest.fn();
    const onFailure = jest.fn();
    const photo = new File(["image"], "photo.png", {type: "image/png"});
    const action = richTextEditorMediaUpload("bob_0", [photo], undefined, false, onSuccess, onFailure, jest.fn());
    const context = {homeOwnerName: "alice_0"} as ActionContext;
    await invokeSaga(collectSagas(sagas), Object.assign(action, {context}));
    await new Promise<void>((resolve: () => void) => setTimeout(resolve, 0));
    expect(onFailure).toHaveBeenCalledWith(0);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({type: "ERROR_THROWN", payload: {e: error}}));
});
