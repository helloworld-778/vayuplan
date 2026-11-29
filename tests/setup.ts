import React from "react";
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

vi.mock("next/image", () => ({
  default: function MockNextImage(
    props: React.ImgHTMLAttributes<HTMLImageElement> & {
      src: string | { src: string };
      priority?: boolean;
      fill?: boolean;
      unoptimized?: boolean;
      quality?: number;
      placeholder?: string;
      blurDataURL?: string;
    }
  ) {
    const {
      src,
      alt = "",
      priority: _priority,
      fill: _fill,
      unoptimized: _unoptimized,
      quality: _quality,
      placeholder: _placeholder,
      blurDataURL: _blurDataURL,
      ...rest
    } = props;
    const resolvedSrc = typeof src === "string" ? src : (src?.src ?? "");
    return React.createElement("img", { src: resolvedSrc, alt, ...rest });
  },
}));

// Mock browser APIs required by Framer Motion in JSDOM
if (typeof window !== "undefined") {
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    });
  }

  if (typeof window.IntersectionObserver === "undefined") {
    class MockIntersectionObserver implements IntersectionObserver {
      readonly root: Element | Document | null = null;
      readonly rootMargin = "0px";
      readonly thresholds: ReadonlyArray<number> = [0];
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      takeRecords = vi.fn().mockReturnValue([]);
    }
    window.IntersectionObserver = MockIntersectionObserver;
    globalThis.IntersectionObserver = MockIntersectionObserver;
  }

  if (typeof window.ResizeObserver === "undefined") {
    class MockResizeObserver implements ResizeObserver {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    window.ResizeObserver = MockResizeObserver;
    globalThis.ResizeObserver = MockResizeObserver;
  }

  if (typeof HTMLCanvasElement !== "undefined") {
    HTMLCanvasElement.prototype.getContext = vi.fn().mockImplementation(() => ({
      scale: vi.fn(),
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    }));
  }
}

afterEach(() => {
  cleanup();
});
