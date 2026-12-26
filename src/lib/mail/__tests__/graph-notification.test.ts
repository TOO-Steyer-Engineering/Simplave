import { describe, expect, it } from "vitest";

import {
  graphNotificationReason,
  parseGraphNotificationBody,
  parseGraphValidationToken,
} from "@/lib/mail/graph-notification";

describe("parseGraphValidationToken", () => {
  it("returns validationToken from query string", () => {
    expect(parseGraphValidationToken(new URL("https://app.test/api?validationToken=abc"))).toBe("abc");
  });

  it("returns null when validationToken is missing or empty", () => {
    expect(parseGraphValidationToken(new URL("https://app.test/api"))).toBeNull();
    expect(parseGraphValidationToken(new URL("https://app.test/api?validationToken="))).toBeNull();
  });
});

describe("parseGraphNotificationBody", () => {
  it("parses Graph notification value entries", () => {
    expect(
      parseGraphNotificationBody({
        value: [
          {
            clientState: "s",
            resource: "Users/x/Messages/y",
            subscriptionId: "1",
            changeType: "created",
          },
        ],
      }),
    ).toEqual([
      {
        subscriptionId: "1",
        clientState: "s",
        resource: "Users/x/Messages/y",
        changeType: "created",
      },
    ]);
  });

  it("keeps empty clientState as null", () => {
    expect(
      parseGraphNotificationBody({
        value: [{ clientState: "", resource: "Users/x/Messages/y", subscriptionId: "1", changeType: "updated" }],
      }),
    ).toEqual([
      {
        subscriptionId: "1",
        clientState: null,
        resource: "Users/x/Messages/y",
        changeType: "updated",
      },
    ]);
  });

  it("returns empty array for invalid bodies", () => {
    expect(parseGraphNotificationBody(null)).toEqual([]);
    expect(parseGraphNotificationBody({})).toEqual([]);
    expect(parseGraphNotificationBody({ value: "nope" })).toEqual([]);
  });
});

describe("graphNotificationReason", () => {
  it("maps message resources to mail", () => {
    expect(graphNotificationReason("Users/x/Messages/y")).toBe("mail");
  });

  it("maps event resources to calendar", () => {
    expect(graphNotificationReason("Users/x/Events/y")).toBe("calendar");
  });
});
