"use client";

import { create } from "zustand";
import type { CanvasElement, CanvasState } from "@/types/canvas";
import { clampElementToCanvas } from "@/lib/canvas-bounds";
import { DEFAULT_BADGE_DESIGN } from "@/data/badges";

function clampElement(
  element: CanvasElement,
  canvasWidth: number,
  canvasHeight: number,
): CanvasElement {
  return {
    ...element,
    ...clampElementToCanvas(element, canvasWidth, canvasHeight),
  };
}

function clampElements(
  elements: CanvasElement[],
  canvasWidth: number,
  canvasHeight: number,
): CanvasElement[] {
  return elements.map((el) => clampElement(el, canvasWidth, canvasHeight));
}

function reorderSide(
  list: CanvasElement[],
  id: string,
  mode: "front" | "back" | "forward" | "backward",
): CanvasElement[] {
  const index = list.findIndex((el) => el.id === id);
  if (index < 0) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  if (!item) return list;

  if (mode === "front") {
    next.push(item);
  } else if (mode === "back") {
    next.unshift(item);
  } else if (mode === "forward") {
    const insertAt = Math.min(index + 1, next.length);
    next.splice(insertAt, 0, item);
  } else {
    const insertAt = Math.max(index - 1, 0);
    next.splice(insertAt, 0, item);
  }
  return next;
}

interface CanvasStore extends CanvasState {
  addElement: (element: CanvasElement) => void;
  updateElement: (id: string, updates: Partial<CanvasElement>) => void;
  deleteElement: (id: string) => void;
  selectElement: (id: string | null) => void;
  clearCanvas: () => void;
  setCanvasSize: (width: number, height: number) => void;
  setBackgroundImage: (imageUrl: string | undefined) => void;
  setBackgroundImageBack: (imageUrl: string | undefined) => void;
  syncBackgrounds: boolean;
  setSyncBackgrounds: (sync: boolean) => void;
  setElements: (elements: {
    front: CanvasElement[];
    back: CanvasElement[];
  }) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  zoom: number;
  setZoom: (zoom: number) => void;
  setActiveSide: (side: "front" | "back") => void;
}

export const useCanvasStore = create<CanvasStore>((set) => ({
  elements: DEFAULT_BADGE_DESIGN.elements,
  enableBackSide: DEFAULT_BADGE_DESIGN.enableBackSide,
  setEnableBackSide: (enable) => set({ enableBackSide: enable }),
  selectedElementId: null,
  canvasWidth: DEFAULT_BADGE_DESIGN.canvasWidth,
  canvasHeight: DEFAULT_BADGE_DESIGN.canvasHeight,
  backgroundImage: undefined,
  backgroundImageBack: undefined,
  syncBackgrounds: false,
  zoom: 1,
  activeSide: "front",

  addElement: (element) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: [
          ...state.elements[state.activeSide],
          clampElement(element, state.canvasWidth, state.canvasHeight),
        ],
      },
      selectedElementId: element.id,
    })),

  updateElement: (id, updates) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: state.elements[state.activeSide].map((el) => {
          if (el.id !== id) return el;
          const merged = { ...el, ...updates };
          if (
            updates.x !== undefined ||
            updates.y !== undefined ||
            updates.width !== undefined ||
            updates.height !== undefined
          ) {
            return clampElement(merged, state.canvasWidth, state.canvasHeight);
          }
          return merged;
        }),
      },
    })),

  deleteElement: (id) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: state.elements[state.activeSide].filter(
          (el) => el.id !== id,
        ),
      },
      selectedElementId:
        state.selectedElementId === id ? null : state.selectedElementId,
    })),

  selectElement: (id) => set({ selectedElementId: id }),

  clearCanvas: () =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: [],
      },
      selectedElementId: null,
    })),

  setCanvasSize: (width, height) =>
    set((state) => ({
      canvasWidth: width,
      canvasHeight: height,
      elements: {
        front: clampElements(state.elements.front, width, height),
        back: clampElements(state.elements.back, width, height),
      },
    })),

  setBackgroundImage: (imageUrl) =>
    set((state) =>
      state.syncBackgrounds
        ? { backgroundImage: imageUrl, backgroundImageBack: imageUrl }
        : { backgroundImage: imageUrl },
    ),

  setBackgroundImageBack: (imageUrl) =>
    set((state) =>
      state.syncBackgrounds
        ? { backgroundImage: imageUrl, backgroundImageBack: imageUrl }
        : { backgroundImageBack: imageUrl },
    ),

  setSyncBackgrounds: (sync) =>
    set((state) => {
      if (!sync) return { syncBackgrounds: false };
      const shared = state.backgroundImage ?? state.backgroundImageBack;
      return {
        syncBackgrounds: true,
        backgroundImage: shared,
        backgroundImageBack: shared,
      };
    }),

  setElements: (elements) =>
    set((state) => ({
      elements: {
        front: clampElements(
          elements.front,
          state.canvasWidth,
          state.canvasHeight,
        ),
        back: clampElements(
          elements.back,
          state.canvasWidth,
          state.canvasHeight,
        ),
      },
      selectedElementId: null,
    })),

  bringToFront: (id) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: reorderSide(
          state.elements[state.activeSide],
          id,
          "front",
        ),
      },
    })),

  sendToBack: (id) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: reorderSide(
          state.elements[state.activeSide],
          id,
          "back",
        ),
      },
    })),

  bringForward: (id) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: reorderSide(
          state.elements[state.activeSide],
          id,
          "forward",
        ),
      },
    })),

  sendBackward: (id) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [state.activeSide]: reorderSide(
          state.elements[state.activeSide],
          id,
          "backward",
        ),
      },
    })),

  setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(3, zoom)) }),

  setActiveSide: (side) => set({ activeSide: side, selectedElementId: null }),
}));
