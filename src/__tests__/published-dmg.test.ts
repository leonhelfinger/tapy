import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  comparePublishedHash,
  publishedUrl,
  readExpectedSha256,
  sha256OfBytes,
  verifyPublishedDmg,
} from "../../scripts/verify-published-dmg.mjs";

const projectRoot = process.cwd();

function readRecordedSha256(): string {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "public/latest.json"), "utf8")
  ) as { sha256?: string; platforms?: Record<string, { sha256?: string }> };
  return manifest.sha256 ?? manifest.platforms?.["darwin-aarch64"]?.sha256 ?? "";
}

function makeFixture(sha256: string): { root: string; cleanup: () => void } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tapy-published-"));
  fs.mkdirSync(path.join(root, "public"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "public/latest.json"),
    JSON.stringify(
      { version: "1.0.0", platforms: { "darwin-aarch64": { sha256 } } },
      null,
      2
    )
  );
  return { root, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

/** Ein fetch, der die Bytes liefert, ohne Netz. */
function fetchReturning(bytes: Uint8Array) {
  return async () =>
    ({
      ok: true,
      status: 200,
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    }) as unknown as Response;
}

describe("published DMG verification", () => {
  it("builds the URL the download button opens", () => {
    expect(publishedUrl()).toBe("https://gettapy.com/downloads/Tapy.dmg");
    expect(publishedUrl("http://127.0.0.1:3418")).toBe(
      "http://127.0.0.1:3418/downloads/Tapy.dmg"
    );
  });

  it("hashes what it downloads, not what the local build thinks", async () => {
    const bytes = new TextEncoder().encode("tapy-dmg-bytes");
    const expected = sha256OfBytes(bytes);
    const fixture = makeFixture(expected);
    try {
      const result = await verifyPublishedDmg({
        projectRoot: fixture.root,
        fetchImpl: fetchReturning(bytes),
      });
      expect(result.ok).toBe(true);
      expect(result.actualSha256).toBe(expected);
      expect(result.message).toContain("[published] OK");
    } finally {
      fixture.cleanup();
    }
  });

  it("fails with both hashes when the served file is a different build", async () => {
    const served = new TextEncoder().encode("an-older-build");
    const fixture = makeFixture("a".repeat(64));
    try {
      const result = await verifyPublishedDmg({
        projectRoot: fixture.root,
        fetchImpl: fetchReturning(served),
      });
      expect(result.ok).toBe(false);
      expect(result.message).toContain("a".repeat(64));
      expect(result.message).toContain(sha256OfBytes(served));
      expect(result.message).toContain("https://gettapy.com/downloads/Tapy.dmg");
    } finally {
      fixture.cleanup();
    }
  });

  it("says a local file is wrong instead of that it serves a different hash", () => {
    const mismatch = comparePublishedHash({
      expectedSha256: "abc",
      actualSha256: "def",
      url: "/tmp/Tapy.dmg",
      source: "file",
    });
    expect(mismatch.ok).toBe(false);
    expect(mismatch.message).toContain("/tmp/Tapy.dmg is def");
    expect(mismatch.message).not.toContain("serves");
  });

  it("names the URL and the cause when the download fails", async () => {
    const fixture = makeFixture("c".repeat(64));
    try {
      await expect(
        verifyPublishedDmg({
          projectRoot: fixture.root,
          fetchImpl: async () => {
            throw new Error("getaddrinfo ENOTFOUND gettapy.com");
          },
        })
      ).rejects.toThrow(
        "[published] cannot fetch https://gettapy.com/downloads/Tapy.dmg: getaddrinfo ENOTFOUND gettapy.com"
      );
    } finally {
      fixture.cleanup();
    }
  });

  it("names the underlying cause the way fetch reports it", async () => {
    const fixture = makeFixture("c".repeat(64));
    try {
      // undici always throws `message: "fetch failed"` and hides the real
      // reason in `cause`; the check has to surface both.
      const failure = new Error("fetch failed", {
        cause: new Error("getaddrinfo ENOTFOUND gettapy.com"),
      });
      await expect(
        verifyPublishedDmg({
          projectRoot: fixture.root,
          fetchImpl: async () => {
            throw failure;
          },
        })
      ).rejects.toThrow(
        "[published] cannot fetch https://gettapy.com/downloads/Tapy.dmg: fetch failed: getaddrinfo ENOTFOUND gettapy.com"
      );
    } finally {
      fixture.cleanup();
    }
  });

  it("compares two hashes without touching the network", () => {
    expect(
      comparePublishedHash({
        expectedSha256: "abc",
        actualSha256: "abc",
        url: "https://example.test/Tapy.dmg",
      }).ok
    ).toBe(true);
    const mismatch = comparePublishedHash({
      expectedSha256: "abc",
      actualSha256: "def",
      url: "https://example.test/Tapy.dmg",
    });
    expect(mismatch.ok).toBe(false);
    expect(mismatch.message).toContain("expects abc");
    expect(mismatch.message).toContain("serves def");
  });

  it("reads the hash of the shipped manifest", () => {
    expect(readExpectedSha256(projectRoot)).toMatch(/^[0-9a-f]{64}$/);
    expect(readExpectedSha256(projectRoot)).toBe(readRecordedSha256());
  });

  it("exits 1 and names both hashes when the local file does not match", () => {
    const file = path.join(os.tmpdir(), "tapy-published-local.dmg");
    fs.writeFileSync(file, "checked-dmg");
    const fixture = makeFixture("b".repeat(64));
    try {
      const result = spawnSync(
        process.execPath,
        ["scripts/verify-published-dmg.mjs", fixture.root, "--local", file],
        { encoding: "utf8" }
      );
      expect(result.status).toBe(1);
      expect(result.stdout).toContain("b".repeat(64));
      expect(result.stdout).toContain(sha256OfBytes(fs.readFileSync(file)));
      expect(result.stdout).toContain("MISMATCH");
      expect(result.stdout).toContain(`${file} is `);
      expect(result.stdout).not.toContain("serves");
    } finally {
      fixture.cleanup();
      fs.rmSync(file, { force: true });
    }
  });

  it("exits 0 when the local file matches the manifest", () => {
    const file = path.join(os.tmpdir(), "tapy-published-ok.dmg");
    fs.writeFileSync(file, "matching-dmg");
    const expected = sha256OfBytes(fs.readFileSync(file));
    const fixture = makeFixture(expected);
    try {
      const result = spawnSync(
        process.execPath,
        ["scripts/verify-published-dmg.mjs", fixture.root, "--local", file],
        { encoding: "utf8" }
      );
      expect(result.status).toBe(0);
      expect(result.stdout).toContain("[published] OK");
      expect(result.stdout).toContain(expected);
    } finally {
      fixture.cleanup();
      fs.rmSync(file, { force: true });
    }
  });
});
