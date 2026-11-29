import { test, expect } from "@playwright/test";
import {
  backendElementsToLayers,
  layersToBackendElements,
} from "../../src/features/editor/element-adapter";
import type { Layer } from "../../src/features/editor/types";

test.describe("Unit: Visual Editor Element Adapter", () => {
  test("converts percentage canvas layers into backend pixel elements and back", () => {
    const layers: Layer[] = [
      {
        id: "title-layer",
        type: "text",
        name: "Certificate Title",
        content: "CERTIFICATE OF EXCELLENCE",
        x: 50,
        y: 25,
        width: 70,
        height: 10,
        fontSize: 32,
        fontFamily: "Georgia",
        fontWeight: "bold",
        color: "#1E293B",
        textAlign: "center",
        letterSpacing: 1,
        lineHeight: 1.2,
        textTransform: "uppercase",
        opacity: 1,
        locked: false,
        visible: true,
      },
      {
        id: "recipient-layer",
        type: "variable",
        name: "Dynamic: NAME",
        content: "{{NAME}}",
        variableKey: "NAME",
        x: 50,
        y: 48,
        width: 60,
        height: 8,
        fontSize: 36,
        fontFamily: "Inter",
        fontWeight: "bold",
        color: "#4338CA",
        textAlign: "center",
        letterSpacing: 0,
        lineHeight: 1.2,
        textTransform: "none",
        opacity: 1,
        locked: false,
        visible: true,
      },
      {
        id: "qr-layer",
        type: "qr",
        name: "Verification QR Code",
        content: "{{verification_url}}",
        x: 88,
        y: 85,
        width: 10,
        height: 14,
        qrSize: 88,
        fontSize: 12,
        fontFamily: "Inter",
        fontWeight: "normal",
        color: "#111111",
        textAlign: "center",
        letterSpacing: 0,
        lineHeight: 1.2,
        textTransform: "none",
        opacity: 1,
        locked: false,
        visible: true,
      },
    ];

    const backendElements = layersToBackendElements(layers);
    expect(backendElements).toHaveLength(3);
    expect(backendElements[0].type).toBe("text");
    expect(backendElements[1].content).toBe("{{recipient_name}}");
    expect(backendElements[2].type).toBe("qr");
    expect(backendElements[2].content).toBe("{{verification_url}}");

    const roundTripped = backendElementsToLayers(backendElements);
    expect(roundTripped).toHaveLength(3);
    expect(roundTripped[0].content).toBe("CERTIFICATE OF EXCELLENCE");
    expect(roundTripped[1].type).toBe("variable");
    expect(roundTripped[1].variableKey).toBe("NAME");
    expect(roundTripped[2].type).toBe("qr");
    expect(Math.abs(roundTripped[0].x - 50)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(roundTripped[0].y - 25)).toBeLessThanOrEqual(0.5);
  });
});
