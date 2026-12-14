import { markdownToHtml } from "ui/control/richtexteditor/markdown/markdown-html";

jest.mock("util/html", () => ({}));

test("links bare domains when converting Markdown to HTML", async () => {
    expect(await markdownToHtml("Go to example.com and `example.org`")).toBe(
        '<p>Go to <a href="http://example.com">example.com</a> and <code>example.org</code></p>\n'
    );
});

test("renders definition lists with inline Markdown extensions", async () => {
    expect(await markdownToHtml("Water\n: H~2~O :smile:\n: x^2^")).toBe(
        "<dl>\n<dt>Water</dt>\n<dd>H<sub>2</sub>O 😄</dd>\n<dd>x<sup>2</sup></dd>\n</dl>\n"
    );
});

test("keeps a line starting with a colon inside the preceding list item", async () => {
    expect(await markdownToHtml("- First\n: Next")).toBe("<ul>\n<li>First\n: Next</li>\n</ul>\n");
});
