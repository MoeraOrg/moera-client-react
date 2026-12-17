import {
    closeRepostDialog, openRepostDialog, repostPosting, repostPostingFailed, repostPostingSucceeded
} from "state/repostdialog/actions";
import reducer from "state/repostdialog/reducer";

describe("repost dialog reducer", () => {
    const open = openRepostDialog("receiver", "Receiver Blog", "post-1", "A post heading", "signed");

    test("opens the requested posting and preserves its details on close", () => {
        const opened = reducer(undefined, open);
        expect(opened).toEqual({
            show: true,
            nodeName: "receiver",
            postingId: "post-1",
            heading: "A post heading",
            fullName: "Receiver Blog",
            visible: "signed",
            submitting: false
        });
        expect(reducer(opened, closeRepostDialog())).toEqual({...opened, show: false});
    });

    test.each([
        {action: repostPostingSucceeded(), show: false},
        {action: repostPostingFailed(), show: true}
    ])("keeps the dialog open during submission and sets show to $show on $action.type", ({action, show}) => {
        const opened = reducer(undefined, open);
        const submitting = reducer(opened, repostPosting("alice", "post-1", "private"));
        expect(submitting).toMatchObject({show: true, submitting: true});
        expect(reducer(submitting, action)).toMatchObject({show, submitting: false});
    });
});
