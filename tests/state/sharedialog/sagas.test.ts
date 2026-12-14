import { ActionContext } from "state/action-types";
import { openShareDialog, shareDialogPrepare } from "state/sharedialog/actions";
import sagas from "state/sharedialog/sagas";
import { dispatch } from "state/store-sagas";

jest.mock("state/store-sagas", () => ({dispatch: jest.fn()}));
jest.mock("state/naming/sagas", () => ({getNodeUri: async () => "https://alice.example.org"}));
jest.mock("ui/browser", () => ({}));
jest.mock("ui/control/richtexteditor/markdown/markdown-html", () => ({htmlToMarkdown: () => "Selected text"}));
jest.mock("util/ui", () => ({hasWindowSelection: () => true, getWindowSelectionHtml: () => "<p>Selected text</p>"}));
jest.mock("util/universal-url", () => ({universalLocation: () => "https://alice.example.org/post/1"}));

const prepare = sagas.find(entry => entry.action === "SHARE_DIALOG_PREPARE")!;
const action = {...shareDialogPrepare("alice_0", "/post/1"), context: {} as ActionContext};
const title = "Selected text";
const url = "https://alice.example.org/post/1";
const share = jest.fn();

beforeEach(() => {
    Object.assign(navigator, {share});
});

afterEach(() => {
    delete window.Android;
    Reflect.deleteProperty(navigator, "share");
    Reflect.deleteProperty(navigator, "canShare");
});

function expectShareDialog() {
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(openShareDialog(title, url).causedBy(action));
}

test("prefers the Android share menu over Web Share", async () => {
    const androidShare = jest.fn();
    Object.assign(window, {Android: {share: androidShare}});

    await prepare.saga(action);

    expect(androidShare).toHaveBeenCalledWith(url, title);
    expect(share).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
});

test("opens the Moera dialog if the Android share menu fails", async () => {
    const androidShare = () => {
        throw new Error("Android share unavailable");
    };
    Object.assign(window, {Android: {share: androidShare}});

    await prepare.saga(action);

    expectShareDialog();
});

test("uses Web Share even when canShare is unavailable", async () => {
    share.mockResolvedValue(undefined);

    await prepare.saga(action);

    expect(share).toHaveBeenCalledWith({title, url});
    expect(dispatch).not.toHaveBeenCalled();
});

test("does not open a second dialog after cancelling the system share menu", async () => {
    share.mockRejectedValue(new DOMException("Cancelled", "AbortError"));

    await prepare.saga(action);

    expect(share).toHaveBeenCalledWith({title, url});
    expect(dispatch).not.toHaveBeenCalled();
});

test("opens the Moera dialog with the same content when Web Share rejects", async () => {
    Object.assign(navigator, {canShare: () => true});
    share.mockRejectedValue(new DOMException("Denied", "NotAllowedError"));

    await prepare.saga(action);

    expect(share).toHaveBeenCalledWith({title, url});
    expectShareDialog();
});

test("opens the Moera dialog when Web Share is unavailable", async () => {
    Reflect.deleteProperty(navigator, "share");

    await prepare.saga(action);

    expectShareDialog();
});

test("opens the Moera dialog when canShare rejects the data", async () => {
    const canShare = jest.fn(() => false);
    Object.assign(navigator, {canShare});

    await prepare.saga(action);

    expect(canShare).toHaveBeenCalledWith({title, url});
    expect(share).not.toHaveBeenCalled();
    expectShareDialog();
});

test("opens the Moera dialog when checking Web Share support throws", async () => {
    const canShare = () => {
        throw new TypeError();
    };
    Object.assign(navigator, {canShare});

    await prepare.saga(action);

    expect(share).not.toHaveBeenCalled();
    expectShareDialog();
});
