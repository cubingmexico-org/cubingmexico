import { describe, expect, it } from "vitest";
import {
  resolveShareImageUpstream,
  WCA_IMAGE_HOSTS,
} from "./share-image-route";

const allowWca = (host: string) => WCA_IMAGE_HOSTS.has(host);

describe("resolveShareImageUpstream", () => {
  it("rebuilds allowed https URLs from host, path and query", () => {
    expect(
      resolveShareImageUpstream(
        "https://Avatars.WorldCubeAssociation.org/a/b.jpg?x=1#frag",
        allowWca,
      ),
    ).toBe("https://avatars.worldcubeassociation.org/a/b.jpg?x=1");
  });

  it("rejects other hosts, protocols, credentials and ports", () => {
    for (const raw of [
      "https://evil.example/a.jpg",
      "http://flagcdn.com/mx.svg",
      "https://user:pass@flagcdn.com/mx.svg",
      "https://flagcdn.com:8443/mx.svg",
      "not a url",
    ]) {
      expect(resolveShareImageUpstream(raw, allowWca)).toBeNull();
    }
  });
});
