import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { ParticulateCanvas } from "@/components/ParticulateCanvas";

describe("ParticulateCanvas Component", () => {
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = vi.fn().mockImplementation(() => ({
      scale: vi.fn(),
      setTransform: vi.fn(),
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

  it("renders chamber variant with clean unmount and resize/intersection observer cleanup", () => {
    const disconnectMock = vi.fn();
    const observeMock = vi.fn();
    const ioDisconnectMock = vi.fn();
    const ioObserveMock = vi.fn();

    vi.stubGlobal(
      "ResizeObserver",
      vi.fn().mockImplementation(() => ({
        observe: observeMock,
        disconnect: disconnectMock,
        unobserve: vi.fn(),
      }))
    );

    vi.stubGlobal(
      "IntersectionObserver",
      vi.fn().mockImplementation(() => ({
        observe: ioObserveMock,
        disconnect: ioDisconnectMock,
        unobserve: vi.fn(),
        takeRecords: vi.fn().mockReturnValue([]),
      }))
    );

    const { unmount } = render(
      <ParticulateCanvas pm25={45} variant="chamber" label="Indoor Chamber" />
    );

    expect(observeMock).toHaveBeenCalled();
    expect(ioObserveMock).toHaveBeenCalled();
    unmount();
    expect(disconnectMock).toHaveBeenCalled();
    expect(ioDisconnectMock).toHaveBeenCalled();
  });

  it("pauses requestAnimationFrame when scrolled offscreen or tab is hidden", () => {
    const callbacks: Array<(entries: IntersectionObserverEntry[]) => void> = [];
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation(() => 42);

    vi.stubGlobal(
      "IntersectionObserver",
      vi.fn().mockImplementation((cb: (entries: IntersectionObserverEntry[]) => void) => {
        callbacks.push(cb);
        return {
          observe: vi.fn(),
          disconnect: vi.fn(),
          unobserve: vi.fn(),
          takeRecords: vi.fn().mockReturnValue([]),
        };
      })
    );

    render(<ParticulateCanvas pm25={200} variant="obsidian-hero" />);
    expect(rafSpy).toHaveBeenCalled();
    expect(callbacks.length).toBeGreaterThan(0);

    // Scroll offscreen -> cancels active animation frame
    callbacks[0]([{ isIntersecting: false } as IntersectionObserverEntry]);
    expect(cancelSpy).toHaveBeenCalledWith(42);

    // Return to viewport -> resumes animation loop
    const countBeforeResume = rafSpy.mock.calls.length;
    callbacks[0]([{ isIntersecting: true } as IntersectionObserverEntry]);
    expect(rafSpy.mock.calls.length).toBeGreaterThan(countBeforeResume);

    rafSpy.mockRestore();
    cancelSpy.mockRestore();
  });
});
