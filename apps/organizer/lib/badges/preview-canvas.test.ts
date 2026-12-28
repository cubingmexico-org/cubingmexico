import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CanvasElement } from "@/types/canvas";
import type { EventId, ExtendedPerson } from "@/types/wcif";
import { drawElements, type BadgePreviewData } from "./preview-canvas";

const toDataURL = vi.hoisted(() => vi.fn(async () => "data:image/png;qr"));
vi.mock("qrcode", () => ({ default: { toDataURL } }));
vi.mock("@/lib/load-fonts", () => ({
  canvasFont: (weight: string, size: number, family: string) =>
    `${weight} ${size}px ${family}`,
  ensureFontLoaded: async () => {},
}));

let loadedImages: string[] = [];

class FakeImage {
  width = 10;
  height = 10;
  crossOrigin = "";
  onload: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  set src(value: string) {
    loadedImages.push(value);
    queueMicrotask(() => this.onload?.());
  }
}

function recordingContext() {
  const texts: string[] = [];
  const ctx = new Proxy(
    {
      fillText: (text: string) => texts.push(text),
      measureText: (text: string) => ({ width: text.length * 5 }),
    } as Record<string | symbol, unknown>,
    {
      get: (target, key) => (key in target ? target[key] : () => {}),
      set: () => true,
    },
  );
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts };
}

beforeEach(() => {
  loadedImages = [];
  toDataURL.mockClear();
  vi.stubGlobal("Image", FakeImage);
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => recordingContext().ctx }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function element(values: Partial<CanvasElement>): CanvasElement {
  return {
    id: values.type ?? "el",
    type: "text",
    x: 0,
    y: 0,
    width: 400,
    height: 40,
    rotation: 0,
    ...values,
  };
}

const ELEMENTS: CanvasElement[] = [
  element({ type: "text", content: "Hola @nombre @grupo" }),
  element({ type: "image", imageUrl: "/avatar.png" }),
  element({ type: "image", imageUrl: "/competition-logo.svg" }),
  element({ type: "image", imageUrl: "/events.svg" }),
  element({ type: "qrcode", qrDataSource: "competition-groups" }),
];

const COMPETITION_EVENTS: EventId[] = ["333", "222", "444"];

function person(values: Partial<ExtendedPerson>): ExtendedPerson {
  return {
    name: "Ana",
    wcaUserId: 1,
    wcaId: "2020ANAA01",
    registrantId: 7,
    countryIso2: "MX",
    gender: "f",
    registration: {
      wcaRegistrationId: 1,
      eventIds: ["444", "333"],
      status: "accepted",
      isCompeting: true,
    },
    avatar: {
      url: "https://avatars.example/ana.jpg",
    } as ExtendedPerson["avatar"],
    roles: [],
    assignments: [],
    personalBests: [],
    extensions: [],
    stateId: "JAL",
    ...values,
  };
}

function badgeData(badgePerson: ExtendedPerson): BadgePreviewData {
  return {
    person: badgePerson,
    states: [],
    teams: [],
    competitionId: "Comp2024",
    competitionEventIds: COMPETITION_EVENTS,
  };
}

describe("drawElements", () => {
  it("fills in a person's badge with their data, avatar, events and groups QR", async () => {
    const { ctx, texts } = recordingContext();
    await drawElements(ctx, ELEMENTS, badgeData(person({})));

    expect(texts.join(" ")).toContain("Hola Ana");
    expect(loadedImages).toContain(
      `/api/image-proxy?url=${encodeURIComponent("https://avatars.example/ana.jpg")}`,
    );
    expect(loadedImages.filter((src) => src.startsWith("/events/"))).toEqual([
      "/events/333.svg",
      "/events/444.svg",
    ]);
    expect(toDataURL).toHaveBeenCalledWith(
      "https://www.competitiongroups.com/competitions/Comp2024/persons/7",
      expect.anything(),
    );
  });

  it("draws group logos, the default fallback, or nothing", async () => {
    const { ctx } = recordingContext();
    const withGroups = person({
      communities: [{ id: "c1", name: "C", image: "/c1.png", icon: null }],
      sponsors: [{ id: "s1", name: "S", image: "/s1.png", icon: null }],
    });
    const elements = [
      element({ type: "image", imageUrl: "/community-logo.svg" }),
      element({
        type: "image",
        imageUrl: "/sponsor-logo.svg",
        sponsorIds: ["s1"],
      }),
    ];

    await drawElements(ctx, elements, badgeData(withGroups));
    expect(loadedImages).toEqual(["/c1.png", "/s1.png"]);

    loadedImages = [];
    await drawElements(ctx, elements, badgeData(person({})));
    expect(loadedImages).toEqual(["/logo.svg", "/logo.svg"]);

    loadedImages = [];
    await drawElements(
      ctx,
      elements.map((el) => ({ ...el, imageFallback: "none" as const })),
      badgeData(person({})),
    );
    expect(loadedImages).toEqual([]);
  });

  it("renders a blank badge without placeholders, person images or the groups QR", async () => {
    const { ctx, texts } = recordingContext();
    await drawElements(
      ctx,
      ELEMENTS,
      badgeData(person({ name: "", registration: null, avatar: null })),
    );

    expect(texts.join(" ")).not.toContain("@");
    expect(loadedImages).not.toContain("/avatar.png");
    expect(loadedImages).toContain("/logo.svg");
    expect(loadedImages.filter((src) => src.startsWith("/events/"))).toEqual([
      "/events/333.svg",
      "/events/222.svg",
      "/events/444.svg",
    ]);
    expect(toDataURL).not.toHaveBeenCalled();
  });

  it("encodes the Cubing México Live QR to the person's competitor page", async () => {
    const { ctx } = recordingContext();
    await drawElements(
      ctx,
      [element({ type: "qrcode", qrDataSource: "cubing-mexico-live" })],
      badgeData(person({})),
    );

    expect(toDataURL).toHaveBeenCalledWith(
      "https://live.cubingmexico.net/Comp2024/competitors/2020ANAA01",
      expect.anything(),
    );
  });

  it("falls back to registrant id when the person has no WCA ID", async () => {
    const { ctx } = recordingContext();
    await drawElements(
      ctx,
      [element({ type: "qrcode", qrDataSource: "cubing-mexico-live" })],
      badgeData(person({ wcaId: null })),
    );

    expect(toDataURL).toHaveBeenCalledWith(
      "https://live.cubingmexico.net/Comp2024/competitors/r-7",
      expect.anything(),
    );
  });

  it("encodes the Cubing México Live QR to the competition on blank badges", async () => {
    const { ctx } = recordingContext();
    await drawElements(
      ctx,
      [element({ type: "qrcode", qrDataSource: "cubing-mexico-live" })],
      badgeData(person({ name: "", registration: null, avatar: null })),
    );

    expect(toDataURL).toHaveBeenCalledWith(
      "https://live.cubingmexico.net/Comp2024",
      expect.anything(),
    );
  });

  it("loads the Cubing México mark when the Live QR includes an icon", async () => {
    const { ctx } = recordingContext();
    await drawElements(
      ctx,
      [
        element({
          type: "qrcode",
          qrDataSource: "cubing-mexico-live",
          qrIncludeIcon: true,
          width: 400,
          height: 400,
        }),
      ],
      badgeData(person({})),
    );

    expect(loadedImages).toContain("/logo-mono.svg");
  });
});
