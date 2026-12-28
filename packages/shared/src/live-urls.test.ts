import { afterEach, describe, expect, it, vi } from "vitest";
import {
  competitionsTableLiveHref,
  cubingMexicoLiveUrl,
  officialLiveUrl,
  onTheSpotRegistrationStatus,
  parseScoretakingSoftware,
  usesClassicWcaLive,
  wcaClassicLiveUrl,
  wcaIlrLiveUrl,
  wcaOnTheSpotRegistrationUrl,
} from "./live-urls";

describe("live urls", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("builds ILR and classic Live URLs", () => {
    vi.stubEnv("WCA_ORIGIN", "");
    expect(wcaIlrLiveUrl("Foo2026")).toBe(
      "https://www.worldcubeassociation.org/competitions/Foo2026/live",
    );
    expect(wcaClassicLiveUrl("Foo2026")).toBe(
      "https://live.worldcubeassociation.org/link/competitions/Foo2026",
    );
    vi.stubEnv("NEXT_PUBLIC_LIVE_URL", "");
    expect(cubingMexicoLiveUrl("Foo2026")).toBe(
      "https://live.cubingmexico.net/Foo2026",
    );
  });

  it("picks official links from scoretaking software", () => {
    vi.stubEnv("WCA_ORIGIN", "");
    expect(officialLiveUrl("Foo2026", "internal")).toBe(
      "https://www.worldcubeassociation.org/competitions/Foo2026/live",
    );
    expect(officialLiveUrl("Foo2026", null)).toBe(
      "https://www.worldcubeassociation.org/competitions/Foo2026/live",
    );
    expect(officialLiveUrl("Foo2026", "wca_live")).toBe(
      "https://live.worldcubeassociation.org/link/competitions/Foo2026",
    );
    expect(officialLiveUrl("Foo2026", "external")).toBe(
      "https://www.worldcubeassociation.org/competitions/Foo2026",
    );
  });

  it("routes the competitions table to Cubing México live", () => {
    vi.stubEnv("NEXT_PUBLIC_LIVE_URL", "https://live.example.test/");
    expect(competitionsTableLiveHref("Foo2026")).toBe(
      "https://live.example.test/Foo2026",
    );
  });

  it("parses scoretaking software values", () => {
    expect(parseScoretakingSoftware("internal")).toBe("internal");
    expect(parseScoretakingSoftware("wca_live")).toBe("wca_live");
    expect(parseScoretakingSoftware("external")).toBe("external");
    expect(parseScoretakingSoftware("other")).toBeNull();
    expect(parseScoretakingSoftware(undefined)).toBeNull();
  });

  it("detects classic WCA Live scoretaking", () => {
    expect(usesClassicWcaLive("wca_live")).toBe(true);
    expect(usesClassicWcaLive("internal")).toBe(false);
    expect(usesClassicWcaLive("external")).toBe(false);
    expect(usesClassicWcaLive(null)).toBe(false);
  });

  it("builds the WCA on-the-spot registration URL", () => {
    vi.stubEnv("WCA_ORIGIN", "");
    expect(wcaOnTheSpotRegistrationUrl("Foo2026")).toBe(
      "https://www.worldcubeassociation.org/competitions/Foo2026/registrations/add",
    );
    vi.stubEnv("WCA_ORIGIN", "http://localhost:4010/");
    expect(wcaOnTheSpotRegistrationUrl("Foo2026")).toBe(
      "http://localhost:4010/competitions/Foo2026/registrations/add",
    );
  });
});

describe("onTheSpotRegistrationStatus", () => {
  const openWindow = {
    registrationOpen: "2026-12-01T00:00:00.000Z",
    registrationClose: "2026-12-20T00:00:00.000Z",
    onTheSpotRegistration: false,
    registrationFull: false,
    cancelledAt: null,
    useWcaRegistration: true,
    endDate: "2026-12-26",
  };
  const duringRegistration = new Date("2026-12-10T12:00:00.000Z");
  const afterClose = new Date("2026-12-22T12:00:00.000Z");

  it("allows walk-ins while registration is open", () => {
    expect(onTheSpotRegistrationStatus(openWindow, duringRegistration)).toEqual(
      {
        allowed: true,
        reason: "registration_open",
        message:
          "El registro está abierto. Puedes agregar competidores en la WCA.",
      },
    );
  });

  it("allows walk-ins after close when on-the-spot is enabled", () => {
    expect(
      onTheSpotRegistrationStatus(
        { ...openWindow, onTheSpotRegistration: true },
        afterClose,
      ),
    ).toEqual({
      allowed: true,
      reason: "on_the_spot",
      message:
        "La inscripción en el lugar está habilitada. Agrega al competidor en la WCA.",
    });
  });

  it("blocks walk-ins when registration is full", () => {
    expect(
      onTheSpotRegistrationStatus(
        { ...openWindow, registrationFull: true, onTheSpotRegistration: true },
        duringRegistration,
      ).reason,
    ).toBe("full");
  });

  it("blocks walk-ins when registration is closed and on-the-spot is off", () => {
    expect(onTheSpotRegistrationStatus(openWindow, afterClose).reason).toBe(
      "closed",
    );
  });

  it("blocks walk-ins before registration opens", () => {
    expect(
      onTheSpotRegistrationStatus(
        { ...openWindow, onTheSpotRegistration: true },
        new Date("2026-11-30T12:00:00.000Z"),
      ).reason,
    ).toBe("not_open_yet");
  });

  it("blocks walk-ins after the competition end date", () => {
    expect(
      onTheSpotRegistrationStatus(
        { ...openWindow, onTheSpotRegistration: true },
        new Date("2026-12-27T12:00:00.000Z"),
      ).reason,
    ).toBe("over");
  });

  it("blocks walk-ins for cancelled competitions", () => {
    expect(
      onTheSpotRegistrationStatus(
        {
          ...openWindow,
          cancelledAt: "2026-12-01T00:00:00.000Z",
          onTheSpotRegistration: true,
        },
        duringRegistration,
      ).reason,
    ).toBe("cancelled");
  });
});
