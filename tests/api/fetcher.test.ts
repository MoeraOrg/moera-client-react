/** @jest-environment node */

import { fetcher, FetcherOptions } from "api/fetcher";
import { delay } from "util/misc";

jest.mock("p-limit", () => () => (run: () => Promise<Response>) => run());
jest.mock("util/misc", () => ({delay: jest.fn()}));

const url = "https://example.org/moera/api/postings";
const headers = {"Idempotency-Key": "post-1"};

afterEach(() => {
    jest.restoreAllMocks();
});

test("POST retries a lost response with the same key and body and a fresh timeout", async () => {
    const timeout = jest.spyOn(AbortSignal, "timeout");
    const response = new Response("{}");
    const send = jest.spyOn(globalThis, "fetch")
        .mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"))
        .mockResolvedValueOnce(response);
    const options = {method: "POST", headers, body: JSON.stringify({bodySrc: "hello"})};

    await expect(fetcher(url, options)).resolves.toBe(response);

    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenNthCalledWith(1, url, expect.objectContaining(options));
    expect(send).toHaveBeenNthCalledWith(2, url, expect.objectContaining(options));
    expect(timeout.mock.calls).toEqual([[30000], [60000]]);
    expect(send.mock.calls[1][1]?.signal).not.toBe(send.mock.calls[0][1]?.signal);
    expect(delay).toHaveBeenCalledWith(1000);
});

test.each([
    {method: "POST", headers: new Headers({"idempotency-key": "post-1"}), attempts: 3},
    {method: "POST", headers: undefined, attempts: 1},
    {method: "POST", headers: {"Idempotency-Key": " "}, attempts: 1},
    {method: "PUT", headers: undefined, attempts: 3},
    {method: "PUT", headers, attempts: 3},
    {method: "GET", headers: undefined, attempts: 3},
    {method: "DELETE", headers: undefined, attempts: 3}
])("$method with $headers stops after $attempts attempt(s)", async (
    {method, headers, attempts}: FetcherOptions & {attempts: number}
) => {
    const error = new TypeError("Network error");
    const send = jest.spyOn(globalThis, "fetch").mockRejectedValue(error);
    await expect(fetcher(url, {method, headers})).rejects.toBe(error);
    expect(send).toHaveBeenCalledTimes(attempts);
    expect(delay).toHaveBeenCalledTimes(attempts - 1);
});

test.each(["POST", "PUT"])("%s returns an HTTP error to the caller immediately", async (method: string) => {
    const response = new Response("{}", {status: 503});
    const send = jest.spyOn(globalThis, "fetch").mockResolvedValue(response);
    await expect(fetcher(url, {method, headers})).resolves.toBe(response);
    expect(send).toHaveBeenCalledTimes(1);
});
