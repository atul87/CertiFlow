import type { Layer } from "./types";

export interface BackendTemplateElement {
  id: string;
  type: "text" | "image" | "shape" | "line" | "qr";
  content?: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  style?: {
    font_family?: string;
    font_size?: number;
    font_weight?: number | string;
    color?: string;
    alignment?: "left" | "center" | "right" | "justify";
    letter_spacing?: number;
    line_height?: number;
    text_transform?: "none" | "uppercase" | "capitalize" | "lowercase";
    opacity?: number;
  };
}

const VAR_TO_BACKEND: Record<string, string> = {
  NAME: "{{recipient_name}}",
  COURSE: "{{program_name}}",
  DATE: "{{issue_date}}",
  SCORE: "{{score}}",
  CERTIFICATE_ID: "{{certificate_id}}",
};

const VAR_DISPLAY_NAMES: Record<string, string> = {
  NAME: "Recipient Name",
  COURSE: "Course Title",
  DATE: "Issue Date",
  SCORE: "Score / Grade",
  CERTIFICATE_ID: "Certificate ID",
};

function detectVariableKey(content: string): string | undefined {
  const trimmed = content.trim();
  if (trimmed === "{{recipient_name}}" || trimmed === "{{NAME}}") return "NAME";
  if (trimmed === "{{program_name}}" || trimmed === "{{course}}" || trimmed === "{{COURSE}}") return "COURSE";
  if (trimmed === "{{issue_date}}" || trimmed === "{{issued_at}}" || trimmed === "{{DATE}}") return "DATE";
  if (trimmed === "{{score}}" || trimmed === "{{SCORE}}") return "SCORE";
  if (trimmed === "{{certificate_id}}" || trimmed === "{{certificate_number}}" || trimmed === "{{CERTIFICATE_ID}}") {
    return "CERTIFICATE_ID";
  }
  return undefined;
}

function normalizeFontWeight(w: number | string | undefined): Layer["fontWeight"] {
  if (w === 800 || w === "800") return "800";
  if (w === 700 || w === "700" || w === "bold") return "bold";
  if (w === 600 || w === "600") return "600";
  if (w === 500 || w === "500") return "500";
  return "normal";
}

function numericFontWeight(w: Layer["fontWeight"]): number {
  if (w === "bold" || w === "700" as any) return 700;
  if (w === "800") return 800;
  if (w === "600") return 600;
  if (w === "500") return 500;
  return 400;
}

export function backendElementsToLayers(
  elements: BackendTemplateElement[] | undefined,
  canvasWidth = 3508,
  canvasHeight = 2480
): Layer[] {
  if (!Array.isArray(elements) || elements.length === 0) return [];
  const scaleRatio = canvasWidth / 960;

  return elements.map((el, index) => {
    const pos = el.position || { x: canvasWidth * 0.25, y: canvasHeight * 0.25 };
    const size = el.size || { width: canvasWidth * 0.5, height: 120 };
    const style = el.style || {};
    const content = el.content || "";
    const variableKey = el.type === "text" ? detectVariableKey(content) : undefined;
    const isQr = el.type === "qr";
    const widthPct = Math.max(6, Math.min(95, (size.width / canvasWidth) * 100));
    const heightPct = Math.max(3, Math.min(90, (size.height / canvasHeight) * 100));
    const centerXPct = Math.max(5, Math.min(95, ((pos.x + size.width / 2) / canvasWidth) * 100));
    const centerYPct = Math.max(5, Math.min(95, ((pos.y + size.height / 2) / canvasHeight) * 100));
    const fontSize = Math.max(10, Math.min(96, Math.round((style.font_size || 36) / scaleRatio)));

    return {
      id: el.id || `layer-${index + 1}`,
      type: isQr ? "qr" : el.type === "shape" || el.type === "line" ? "shape" : variableKey ? "variable" : "text",
      name: isQr ? "Verification QR Code" : variableKey ? (VAR_DISPLAY_NAMES[variableKey] || `Dynamic: ${variableKey}`) : `Text Layer ${index + 1}`,
      content: isQr ? "{{verification_url}}" : content,
      variableKey,
      x: Math.round(centerXPct * 10) / 10,
      y: Math.round(centerYPct * 10) / 10,
      width: Math.round(widthPct * 10) / 10,
      height: Math.round(heightPct * 10) / 10,
      fontSize,
      fontFamily: style.font_family || "Inter",
      fontWeight: normalizeFontWeight(style.font_weight),
      color: style.color || "#1A1A1A",
      textAlign: style.alignment && style.alignment !== "justify" ? style.alignment : "center",
      letterSpacing: style.letter_spacing ?? 0,
      lineHeight: style.line_height ?? 1.25,
      textTransform: style.text_transform || "none",
      opacity: style.opacity ?? 1,
      locked: false,
      visible: true,
      autoFit: Boolean(variableKey),
      minFontSize: variableKey ? 14 : undefined,
      qrSize: isQr ? Math.max(64, Math.min(180, Math.round(size.width / scaleRatio))) : undefined,
    };
  });
}

export function layersToBackendElements(
  layers: Layer[],
  canvasWidth = 3508,
  canvasHeight = 2480
): BackendTemplateElement[] {
  const scaleRatio = canvasWidth / 960;
  const seen = new Set<string>();

  return layers.map((layer, index) => {
    let elemId = (layer.id || `elem_${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    while (seen.has(elemId)) {
      elemId = `${elemId}_${index}`;
    }
    seen.add(elemId);

    const isQr = layer.type === "qr";
    const isShape = layer.type === "shape" || layer.type === "badge" || layer.type === "divider";
    const backendType: BackendTemplateElement["type"] = isQr ? "qr" : isShape ? "shape" : "text";

    const widthPx = isQr
      ? Math.max(120, Math.round((layer.qrSize || 88) * scaleRatio))
      : Math.max(80, Math.round(((layer.width ?? 60) / 100) * canvasWidth));
    const heightPx = isQr
      ? widthPx
      : Math.max(50, Math.round(((layer.height ?? 8) / 100) * canvasHeight));

    const xPx = Math.max(
      0,
      Math.min(canvasWidth - 20, Math.round((layer.x / 100) * canvasWidth - widthPx / 2))
    );
    const yPx = Math.max(
      0,
      Math.min(canvasHeight - 20, Math.round((layer.y / 100) * canvasHeight - heightPx / 2))
    );

    const rawContent = isQr
      ? "{{verification_url}}"
      : layer.variableKey
      ? VAR_TO_BACKEND[layer.variableKey] || `{{${layer.variableKey.toLowerCase()}}}`
      : layer.type === "signature"
      ? `${layer.signerName || layer.content}${layer.signerTitle ? ` — ${layer.signerTitle}` : ""}`
      : layer.content;

    return {
      id: elemId,
      type: backendType,
      content: rawContent,
      position: { x: xPx, y: yPx },
      size: { width: widthPx, height: heightPx },
      style: {
        font_family: layer.fontFamily || "Inter",
        font_size: Math.max(16, Math.round((layer.fontSize || 18) * scaleRatio)),
        font_weight: numericFontWeight(layer.fontWeight),
        color: layer.color && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(layer.color)
          ? layer.color
          : "#1A1A1A",
        alignment: layer.textAlign || "center",
        letter_spacing: layer.letterSpacing || 0,
        line_height: layer.lineHeight || 1.25,
        text_transform: layer.textTransform || "none",
        opacity: layer.opacity ?? 1,
      },
    };
  });
}
