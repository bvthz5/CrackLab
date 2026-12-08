import { describe, expect, it } from "vitest";
import { ALL_NAV_ITEMS, getRouteMeta, NAV_SECTIONS } from "../components/layout/navigation";

describe("CrackLab Phase 6 Navigation & Route Integrity", () => {
  it("defines the four required sidebar sections in exact order", () => {
    expect(NAV_SECTIONS.map((s) => s.title)).toEqual([
      "MAIN",
      "MY LEARNING",
      "LIBRARY",
      "SYSTEM",
    ]);
  });

  it("includes every required navigation item with unique routes", () => {
    const labels = ALL_NAV_ITEMS.map((item) => item.label);
    expect(labels).toEqual([
      "Dashboard",
      "Notes",
      "MCQ Lab",
      "Written Exam Lab",
      "Exam History",
      "Weak Topics",
      "Revision Center",
      "Learning Resources",
      "Exam Templates",
      "Settings",
      "Local AI Status",
    ]);

    const hrefs = ALL_NAV_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("resolves accurate breadcrumbs and page titles for all routes", () => {
    expect(getRouteMeta("/").title).toBe("Dashboard");
    expect(getRouteMeta("/notes").title).toBe("Notes");
    expect(getRouteMeta("/mcq-lab").title).toBe("MCQ Lab");
    expect(getRouteMeta("/written-exam").title).toBe("Written Exam Lab");
    expect(getRouteMeta("/exam-history").title).toBe("Exam History");
    expect(getRouteMeta("/weak-topics").title).toBe("Weak Topics");
    expect(getRouteMeta("/revision-center").title).toBe("Revision Center");
    expect(getRouteMeta("/resources").title).toBe("Learning Resources");
    expect(getRouteMeta("/exam-templates").title).toBe("Exam Templates");
    expect(getRouteMeta("/settings").title).toBe("Settings");
    expect(getRouteMeta("/ai-status").title).toBe("Local AI Status");
    expect(getRouteMeta("/ai-test").title).toBe("Local AI Status");
    expect(getRouteMeta("/search").title).toBe("Global Search");
  });
});
