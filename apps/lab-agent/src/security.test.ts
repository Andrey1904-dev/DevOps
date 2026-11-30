import { describe, it, expect } from "vitest";
import {
  allowedRequest,
  createArgs,
  ORIGIN,
  sameSecret,
  sessionValid,
} from "./security.ts";
describe("loopback agent security boundaries", () => {
  it("rejects hostile origins and rebinding Host", () => {
    expect(allowedRequest("127.0.0.1:4318", ORIGIN)).toBe(true);
    expect(allowedRequest("evil.example:4318", ORIGIN)).toBe(false);
    expect(allowedRequest("127.0.0.1:4318", "https://evil.example")).toBe(
      false,
    );
    expect(allowedRequest("localhost:4318", ORIGIN)).toBe(false);
  });
  it("requires correct, unexpired session and handles malformed secrets", () => {
    expect(sameSecret(undefined, "secret")).toBe(false);
    expect(sameSecret("wrong", "secret")).toBe(false);
    expect(sessionValid("token", { token: "token", expires: 100 }, 99)).toBe(
      true,
    );
    expect(sessionValid("token", { token: "token", expires: 100 }, 100)).toBe(
      false,
    );
  });
  it("has bounded, nonprivileged, host-independent Docker arguments", () => {
    const args = createArgs();
    expect(args).toContain("--read-only");
    expect(args).toContain("--cap-drop");
    expect(args).toContain("none");
    expect(args).toContain("128m");
    expect(args).not.toContain("--privileged");
    expect(args).not.toContain("-v");
    expect(args.join(" ")).not.toContain("docker.sock");
    expect(args).toContain(
      "/workspace:rw,noexec,nosuid,size=16777216,uid=1000,gid=1000",
    );
  });
});

import { checkerFailure } from "./security.ts";
describe("checker failure versus execution error", () => {
  it("accepts only explicit negative checker protocol", () => {
    expect(
      checkerFailure({
        code: 1,
        stdout: "ACADEMY_CHECK_FAILED: Нет файла\n",
        stderr: "",
      }),
    ).toBe("Нет файла");
    expect(
      checkerFailure({
        code: 1,
        stdout: "",
        stderr: "Cannot connect to Docker daemon",
      }),
    ).toBeUndefined();
    expect(
      checkerFailure({
        code: 127,
        stdout: "ACADEMY_CHECK_FAILED: Нет файла",
        stderr: "",
      }),
    ).toBeUndefined();
    expect(
      checkerFailure({
        code: 1,
        stdout: "ACADEMY_CHECK_FAILED: Нет файла",
        killed: true,
      }),
    ).toBeUndefined();
    expect(
      checkerFailure({ code: 1, stdout: "unexpected output", stderr: "" }),
    ).toBeUndefined();
  });
});
