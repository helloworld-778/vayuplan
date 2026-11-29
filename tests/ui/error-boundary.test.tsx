import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import GlobalError from "@/app/error";
import AssistantError from "@/app/assistant/error";
import NotFound from "@/app/not-found";

describe("Next.js App Router Error Boundaries & 404 Page", () => {
  it("renders GlobalError without exposing raw error stack/message and invokes reset", () => {
    const reset = vi.fn();
    const internalError = Object.assign(
      new Error("SENSITIVE_DB_CONNECTION_STRING_LEAK"),
      { digest: "err_123" }
    );

    render(<GlobalError error={internalError} reset={reset} />);

    expect(
      screen.getByRole("heading", { name: /Unable to load this page right now/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/SENSITIVE_DB_CONNECTION_STRING_LEAK/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Try Again/i }));
    expect(reset).toHaveBeenCalledTimes(1);

    const homeLink = screen.getByRole("link", { name: /Return to Overview/i });
    expect(homeLink).toHaveAttribute("href", "/");
  });

  it("renders AssistantError recovery UI and hides sensitive error text", () => {
    const reset = vi.fn();
    const internalError = new Error("INTERNAL_GEMINI_KEY_TOKEN_XYZ");

    render(<AssistantError error={internalError} reset={reset} />);

    expect(
      screen.getByRole("heading", { name: /Air Intelligence Workspace Interrupted/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/INTERNAL_GEMINI_KEY_TOKEN_XYZ/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Retry Workspace/i }));
    expect(reset).toHaveBeenCalledTimes(1);

    expect(screen.getByRole("link", { name: /Back to Overview/i })).toHaveAttribute(
      "href",
      "/"
    );
  });

  it("renders NotFound 404 page with navigation links back to / and /assistant", () => {
    render(<NotFound />);

    expect(screen.getByRole("heading", { name: /Page Not Found/i })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Air Quality Assistant/i })
    ).toHaveAttribute("href", "/assistant");
    expect(screen.getByRole("link", { name: /Return Home/i })).toHaveAttribute(
      "href",
      "/"
    );
  });
});
