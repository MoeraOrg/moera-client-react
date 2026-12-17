import { getCanonicalLocation } from "util/universal-url";

jest.mock("api", () => ({}));

const root = "https://example.org";

test("reads a space-separated X-Moera header without truncating the page query", () => {
    const header = "name=alice_0 page=/post/1?comment=2&media=3";
    expect(getCanonicalLocation(root, "/original", "old=1", "anchor", header)).toEqual({
        name: "alice_0", rootLocation: root, path: "/post/1", query: "comment=2&media=3", hash: "anchor"
    });
});

test("decodes the node name once and keeps the original location when page is absent", () => {
    const header = "root=/blog  name=%D0%AF%2520_1";
    expect(getCanonicalLocation(root, "/profile", "a=1", null, header)).toEqual({
        name: "Я%20_1", rootLocation: root + "/blog", path: "/profile", query: "a=1", hash: null
    });
});

test("keeps encoded delimiters in the virtual page URL", () => {
    const header = "page=/search?q=a%26b%3Dc";
    expect(getCanonicalLocation(root, "/", null, null, header).query).toBe("q=a%26b%3Dc");
});

test.each([null, "true"])("keeps the original location for X-Moera: %s", header => {
    expect(getCanonicalLocation(root, "/timeline", "before=1", null, header)).toEqual({
        name: null, rootLocation: root, path: "/timeline", query: "before=1", hash: null
    });
});
