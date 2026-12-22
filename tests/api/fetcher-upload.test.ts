import { fetcher } from "api/fetcher";
import { delay } from "util/misc";

jest.mock("p-limit", () => () => (run: () => Promise<Response>) => run());
jest.mock("util/misc", () => ({delay: jest.fn()}));

afterEach(() => {
    jest.restoreAllMocks();
});

test.each(["error", "timeout"])("PUT with upload progress retries the entire chunk after %s", async (event: string) => {
    const body = new File(["chunk"], "file");
    const onProgress = jest.fn();
    jest.spyOn(XMLHttpRequest.prototype, "status", "get").mockReturnValue(200);
    const send = jest.spyOn(XMLHttpRequest.prototype, "send")
        .mockImplementationOnce(function (this: XMLHttpRequest) {
            this.dispatchEvent(new Event(event));
        })
        .mockImplementationOnce(function (this: XMLHttpRequest) {
            this.upload.dispatchEvent(new ProgressEvent("progress", {lengthComputable: true, loaded: 5, total: 5}));
            this.dispatchEvent(new Event("load"));
        });

    const response = await fetcher("/media/upload/id/0", {method: "PUT", body, onProgress});

    expect(response.ok).toBe(true);
    expect(send.mock.calls).toEqual([[body], [body]]);
    expect(send.mock.contexts[0]).not.toBe(send.mock.contexts[1]);
    expect(send.mock.contexts.map(xhr => xhr.timeout)).toEqual([60000, 120000]);
    expect(onProgress).toHaveBeenCalledWith(5, 5);
    expect(delay).toHaveBeenCalledTimes(1);
});

test("POST upload without a key fails on the first network error", async () => {
    const send = jest.spyOn(XMLHttpRequest.prototype, "send").mockImplementation(function (this: XMLHttpRequest) {
        this.dispatchEvent(new Event("error"));
    });
    const options = {method: "POST", body: new File(["file"], "file"), onProgress: jest.fn()};

    await expect(fetcher("/media/private", options)).rejects.toBe("Upload failed");
    expect(send).toHaveBeenCalledTimes(1);
});
