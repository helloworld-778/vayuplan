import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { ParticulateCanvas } from "@/components/ParticulateCanvas";

describe("ParticulateCanvas Component", () => {
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = vi.fn().mockImplementation(() => ({
      scale: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    }));
  });

  it("renders canvas element with aria-hidden and pointer-events-none", () => {
    const { container } = render(
      <ParticulateCanvas pm25={180} variant="obsidian-hero" label="Hero Canvas" />
    );

    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper).toHaveAttribute("aria-hidden", "true");
    expect(wrapper.className).toContain("pointer-events-none");
    expect(wrapper.className).toContain("absolute inset-0");

    const canvas = container.querySelector("canvas");
    expect(canvas).toBeInTheDocument();
  });

  it("renders chamber variant with clean unmount and resize observer cleanup", () => {
    const disconnectMock = vi.fn();
    const observeMock = vi.fn();

    vi.stubGlobal(
      "ResizeObserver",
      vi.fn().mockImplementation(() => ({
        observe: observeMock,
        disconnect: disconnectMock,
        unobserve: vi.fn(),
      }))
    );

    const { unmount } = render(
      <ParticulateCanvas pm25={45} variant="chamber" label="Indoor Chamber" />
    );

    expect(observeMock).toHaveBeenCalled();
    unmount();
    expect(disconnectMock).toHaveBeenCalled();
  });
});
