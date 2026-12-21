import { themes } from "@visactor/vtable";

const border = "#f0f0f0";
const text = "rgba(0, 0, 0, 0.88)";
const primary = "#1677ff";

export function createCanvasTableTheme(hoverColor = "#f5f5f5") {
  return themes.SIMPLIFY.extends({
    defaultStyle: {
      borderColor: border,
      borderLineWidth: 1,
    },
    frameStyle: {
      borderColor: border,
      borderLineWidth: 1,
    },
    headerStyle: {
      bgColor: "#fafafa",
      color: text,
      fontSize: 12,
      fontWeight: "bold",
      borderColor: border,
      borderLineWidth: 1,
      padding: [6, 8, 6, 8],
      hover: {
        cellBgColor: "#fafafa",
      },
    },
    bodyStyle: {
      bgColor: "#ffffff",
      color: text,
      fontSize: 12,
      borderColor: border,
      borderLineWidth: 1,
      padding: [6, 8, 6, 8],
      hover: {
        cellBgColor: hoverColor,
        inlineRowBgColor: hoverColor,
      },
    },
    checkboxStyle: {
      checkedFill: primary,
      checkedStroke: primary,
    },
    radioStyle: {
      checkedFill: primary,
      checkedStroke: primary,
    },
    selectionStyle: {
      cellBgColor: "transparent",
      cellBorderColor: primary,
      cellBorderLineWidth: 2,
      inlineRowBgColor: "#e6f4ff",
    },
    scrollStyle: {
      visible: "always",
      width: 10,
      barToSide: true,
      scrollRailColor: "#ffffff",
      scrollSliderColor: "#c1c1c1",
    },
    columnResize: {
      lineColor: primary,
      bgColor: "#e6f4ff",
      labelBackgroundFill: primary,
      labelColor: "#ffffff",
    },
  });
}

export const canvasTableTheme = createCanvasTableTheme();
