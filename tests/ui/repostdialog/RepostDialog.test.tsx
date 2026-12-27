import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import RepostDialog from "ui/repostdialog/RepostDialog";
import { REL_CURRENT, REL_HOME, RelNodeName } from "util/rel-node-name";

const mockDispatch = jest.fn();
let mockNameDisplayMode = "both";
const createState = () => ({
    home: {owner: {name: "bob_0" as string | null}, root: {location: "https://bob.example"}},
    node: {owner: {name: "receiver_0"}},
    repostDialog: {
        show: true,
        nodeName: "receiver_0" as string | RelNodeName,
        postingId: "post-1",
        heading: "A post heading",
        fullName: "Receiver Blog",
        visible: "signed",
        submitting: false
    }
});
let mockState: ReturnType<typeof createState>;

jest.mock("api", () => ({NodeName: jest.requireActual("api/node-name").NodeName}));

jest.mock('react-redux', () => ({
    useSelector: (selector: (state: unknown) => unknown) => selector(mockState)
}));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({t: (text: string, values?: {heading?: string}) =>
        values?.heading == null ? text : `${text}:${values.heading}`}),
    Trans: ({i18nKey, values, components}: {
        i18nKey: string;
        values: {name: string; heading: string};
        components: {b: React.ReactNode};
    }) => <span data-i18n-key={i18nKey}>{components.b && <b>{values.name}</b>}{values.heading}</span>
}));

jest.mock("ui/hook", () => ({
    useDispatcher: () => mockDispatch
}));

jest.mock("ui/browser", () => ({}));

jest.mock("state/settings/selectors", () => ({
    getSetting: () => "public"
}));

jest.mock("ui/nodename/hooks", () => ({
    useNameDisplayMode: () => mockNameDisplayMode
}));

jest.mock("state/store-sagas", () => ({
    dispatch: (...args: unknown[]) => mockDispatch(...args)
}));

jest.mock("ui/control/field", () => ({
    PrincipalField: ({values}: {values: string[]}) => <div data-principals={values.join(",")}/>
}));

jest.mock("ui/control", () => ({
    ModalDialog: ({title, onClose, children}: {
        title: string;
        onClose: () => void;
        children: React.ReactNode;
    }) => (
        <section>
            <h1>{title}</h1>
            <button type="button" onClick={onClose}>close</button>
            {children}
        </section>
    ),
    Button: ({type = "button", onClick, children}: {
        type?: "button" | "submit";
        onClick?: () => void;
        children: React.ReactNode;
    }) => <button type={type} onClick={onClick}>{children}</button>
}));

describe("repost dialog", () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}));

    afterAll(() => Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false}));

    beforeEach(() => {
        mockDispatch.mockClear();
        mockState = createState();
        mockNameDisplayMode = "both";
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    test("shows the node name in the share prompt and closes through the dialog action", () => {
        act(() => root.render(<RepostDialog/>));

        expect(container.querySelector("h1")?.textContent).toBe("repost");
        expect(container.querySelectorAll("form")).toHaveLength(1);
        const prompt = container.querySelector('[data-i18n-key="share-post-your-blog"]');
        expect(prompt).not.toBeNull();
        expect(prompt?.querySelector("b")?.textContent).toBe("Receiver Blog (receiver)");
        expect(prompt?.textContent).toContain("A post heading");

        const cancel = Array.from(container.querySelectorAll("button"))
            .find((button: HTMLButtonElement) => button.textContent === "cancel");
        act(() => cancel?.click());
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({type: "CLOSE_REPOST_DIALOG"}));
    });

    test("uses private for the only-me choice and restricted-post default", async () => {
        mockState.repostDialog.visible = "subscribed";
        await act(async () => root.render(<RepostDialog/>));

        expect(container.querySelector("[data-principals]")?.getAttribute("data-principals"))
            .toBe("public,signed,subscribed,friends,private");
        await act(async () => {
            container.querySelector("form")?.dispatchEvent(new Event("submit", {bubbles: true, cancelable: true}));
        });
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
            type: "REPOST_POSTING",
            payload: {nodeName: "receiver_0", postingId: "post-1", postingView: "private"}
        }));
    });

    test.each([
        {nodeName: "bob_0", dir: "ltr"},
        {nodeName: REL_HOME, dir: "rtl"},
        {nodeName: REL_CURRENT, dir: "ltr"},
        {nodeName: "https://bob.example", dir: "rtl"}
    ])("keeps the prompt and visibility for a home posting (%p)", async ({nodeName, dir}) => {
        container.dir = dir;
        if (nodeName === REL_CURRENT) {
            mockState.node.owner.name = "bob_0";
        } else if (nodeName === mockState.home.root.location) {
            mockState.home.owner.name = null;
        }
        mockState.repostDialog.nodeName = nodeName;
        mockState.repostDialog.visible = "subscribed";
        await act(async () => root.render(<RepostDialog/>));

        const prompt = container.querySelector("form p");
        expect(prompt?.textContent).toBe("repeat-your-post:A post heading");
        expect(prompt?.querySelector("b")).toBeNull();
        await act(async () => {
            container.querySelector("form")?.dispatchEvent(new Event("submit", {bubbles: true, cancelable: true}));
        });
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
            type: "REPOST_POSTING",
            payload: {nodeName, postingId: "post-1", postingView: "subscribed"}
        }));
    });

    test("uses the configured display mode for the node name", () => {
        mockNameDisplayMode = "name";
        act(() => root.render(<RepostDialog/>));

        expect(container.querySelector('[data-i18n-key="share-post-your-blog"] b')?.textContent).toBe("receiver");
    });

    test("submits the source posting with the selected visibility", async () => {
        await act(async () => root.render(<RepostDialog/>));

        await act(async () => {
            container.querySelector("form")?.dispatchEvent(new Event("submit", {bubbles: true, cancelable: true}));
        });

        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
            type: "REPOST_POSTING",
            payload: {nodeName: "receiver_0", postingId: "post-1", postingView: "signed"}
        }));
    });
});
