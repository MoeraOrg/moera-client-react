import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { MediaAttachment } from "api";
import EntryHtml from "ui/entry/EntryHtml";
import { safeHtml, safePreviewHtml } from "util/html";

jest.mock('react-redux', () => ({useSelector: () => false}));
jest.mock("api", () => ({}));
jest.mock("state/settings/selectors", () => ({}));
jest.mock("ui/katex", () => ({}));
jest.mock("ui/nodename/NodeNameMention", () => () => null);
jest.mock("ui/navigation/Jump", () => () => null);
jest.mock("ui/entry/link-click-intercept", () => ({}));
jest.mock("ui/entry/EntryImage", () => () => <img alt="attachment"/>);
jest.mock("ui/entry/EntryVideo", () => () => null);
jest.mock("ui/entry/EntryExpandAllDetailsButton", () => () => null);
jest.mock("ui/entry/MrSpoiler", () => () => null);
jest.mock("util/media-images", () => ({mediaHashStrip: (hash: string) => hash}));

test.each([safeHtml, safePreviewHtml])("renders entry directions prepared by %p", async sanitize => {
    const container = document.createElement("div");
    const root = createRoot(container);
    const media = [{media: {hash: "attachment"}} as MediaAttachment];
    const html = `
        <p dir="ltr">שלום</p>
        <h1>שלום</h1><h2>Heading</h2><h3>Heading</h3><h4>Heading</h4><h5>Heading</h5><h6>Heading</h6>
        <ol><li>שלום<ul dir="ltr"><li>English</li></ul></li><li>English</li></ol>
        <blockquote><ul><li>English</li></ul></blockquote>
        <blockquote dir="ltr"><p>שלום</p><blockquote>English</blockquote></blockquote>
        <figure><img src="https://example.com/image.png" alt=""><figcaption>שלום</figcaption></figure>
        <figure><img src="hash:attachment"><figcaption>English</figcaption></figure>
        <details><summary class="fs-3"><strong>שלום</strong></summary><p>Body</p></details>
        <pre dir="rtl"><code>שלום</code></pre>
    `;

    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    try {
        const sanitizedHtml = sanitize(html, null, false);
        await act(async () => root.render(<EntryHtml html={sanitizedHtml} media={media}/>));

        const headings = Array.from(container.querySelectorAll(
            sanitize === safeHtml ? "h1, h2, h3, h4, h5, h6" : "b"
        ));
        expect(headings.map(heading => heading.getAttribute("dir"))).toEqual(Array(6).fill("auto"));
        expect(container.querySelector("p[dir=auto]")?.textContent).toBe("שלום");
        expect(container.querySelectorAll("ol[dir=auto], blockquote > ul[dir=auto]")).toHaveLength(2);
        expect(container.querySelector("ol ul[dir], li[dir]")).toBeNull();
        expect(container.querySelectorAll("blockquote[dir=auto]")).toHaveLength(3);
        expect(container.querySelectorAll("figure img + figcaption[dir=auto], figure span + figcaption[dir=auto]"))
            .toHaveLength(2);
        expect(container.querySelector("summary.fs-3[dir=auto] strong")?.textContent).toBe("שלום");
        expect(container.querySelector("pre[dir=ltr] code")?.textContent).toBe("שלום");
    } finally {
        await act(async () => root.unmount());
        Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: false});
    }
});
