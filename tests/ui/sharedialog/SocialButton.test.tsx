import { act } from 'react';
import { createRoot } from 'react-dom/client';

import { ClientState } from "state/state";
import SocialButton from "ui/sharedialog/SocialButton";
import { getSocialButtons, SOCIAL_BUTTONS, SocialButtonType } from "ui/sharedialog/social-buttons";

const mockDispatch = jest.fn();
const mockState = {} as ClientState;
const mockUsage = Object.freeze({twitter: 4, x: 2, telegram: 5});

jest.mock('react-redux', () => ({
    useSelector: (selector: (state: ClientState) => unknown) => selector(mockState)
}));
jest.mock("api", () => ({CLIENT_SETTINGS_PREFIX: "client.mercy."}));
jest.mock("state/settings/selectors", () => ({getSetting: () => mockUsage}));
jest.mock("ui/hook", () => ({useDispatcher: () => mockDispatch}));

const url = "https://example.org/post?one=1&two=2";
const title = "Moera & X";

function clickSocialButton(type: SocialButtonType) {
    const container = document.createElement("div");
    const root = createRoot(container);
    const open = jest.spyOn(window, "open").mockReturnValue(null);
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    try {
        act(() => root.render(<SocialButton type={type} url={url} title={title}/>));
        act(() => container.querySelector("button")!.click());
        expect(open).toHaveBeenCalledTimes(1);
        return open.mock.calls[0];
    } finally {
        act(() => root.unmount());
        open.mockRestore();
    }
}

test.each(SOCIAL_BUTTONS.filter(type => type !== "email"))("opens %s in a new tab", type => {
    expect(clickSocialButton(type)).toEqual([expect.any(String), "_blank"]);
});

test("shares on X and preserves the combined Twitter and X usage count", () => {
    expect(getSocialButtons(mockState).slice(0, 3)).toEqual(["x", "telegram", "email"]);

    const [link] = clickSocialButton("x");
    const intent = new URL(String(link));
    expect(intent.origin + intent.pathname).toBe("https://x.com/intent/post");
    expect(intent.searchParams.get("url")).toBe(url);
    expect(intent.searchParams.get("text")).toBe(title);
    expect(mockDispatch.mock.calls[0][0].type).toBe("CLOSE_SHARE_DIALOG");
    const update = mockDispatch.mock.calls[1][0];
    expect(update.type).toBe("SETTINGS_UPDATE");
    expect(update.payload.settings[0].name).toBe("client.mercy.share.social-buttons.usage");
    expect(JSON.parse(update.payload.settings[0].value)).toEqual({x: 7, telegram: 5});
});
