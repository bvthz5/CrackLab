import {
  AlertTriangle,
  BookOpen,
  CheckSquare,
  Cpu,
  FileCode2,
  FilePenLine,
  FolderOpen,
  History,
  LayoutDashboard,
  RotateCcw,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly section: "MAIN" | "MY LEARNING" | "LIBRARY" | "SYSTEM";
  readonly description: string;
}

export interface NavSection {
  readonly title: "MAIN" | "MY LEARNING" | "LIBRARY" | "SYSTEM";
  readonly items: readonly NavItem[];
}

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    title: "MAIN",
    items: [
      {
        href: "/",
        label: "Dashboard",
        icon: LayoutDashboard,
        section: "MAIN",
        description: "Learning overview, certifications & recent progress",
      },
      {
        href: "/notes",
        label: "Notes",
        icon: BookOpen,
        section: "MAIN",
        description: "Structured Azure study notes & long-form reader",
      },
      {
        href: "/mcq-lab",
        label: "MCQ Lab",
        icon: CheckSquare,
        section: "MAIN",
        description: "Timed Azure exam simulations & question generation",
      },
      {
        href: "/written-exam",
        label: "Written Exam Lab",
        icon: FilePenLine,
        section: "MAIN",
        description: "Commands, definitions & technical rubric grading",
      },
    ],
  },
  {
    title: "MY LEARNING",
    items: [
      {
        href: "/exam-history",
        label: "Exam History",
        icon: History,
        section: "MY LEARNING",
        description: "Past MCQ exams, written submissions & detailed reviews",
      },
      {
        href: "/weak-topics",
        label: "Weak Topics",
        icon: AlertTriangle,
        section: "MY LEARNING",
        description: "Topic accuracy analysis & targeted remediation",
      },
      {
        href: "/revision-center",
        label: "Revision Center",
        icon: RotateCcw,
        section: "MY LEARNING",
        description: "Incorrect questions, Mode A & Mode B revision exams",
      },
    ],
  },
  {
    title: "LIBRARY",
    items: [
      {
        href: "/resources",
        label: "Learning Resources",
        icon: FolderOpen,
        section: "LIBRARY",
        description: "PDF, DOCX, Markdown & Microsoft Learn URL library",
      },
      {
        href: "/exam-templates",
        label: "Exam Templates",
        icon: FileCode2,
        section: "LIBRARY",
        description: "Template pattern analysis & simulation blueprints",
      },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      {
        href: "/settings",
        label: "Settings",
        icon: Settings,
        section: "SYSTEM",
        description: "System health, model selection & local configuration",
      },
      {
        href: "/ai-status",
        label: "Local AI Status",
        icon: Cpu,
        section: "SYSTEM",
        description: "Ollama telemetry, installed models & live prompt tests",
      },
    ],
  },
];

export const ALL_NAV_ITEMS: readonly NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);

export function getRouteMeta(pathname: string): {
  readonly title: string;
  readonly breadcrumbs: readonly { readonly label: string; readonly href?: string }[];
} {
  if (pathname === "/search") {
    return {
      title: "Global Search",
      breadcrumbs: [{ label: "CrackLab", href: "/" }, { label: "Search" }],
    };
  }
  if (pathname === "/ai-test") {
    return {
      title: "Local AI Status",
      breadcrumbs: [
        { label: "CrackLab", href: "/" },
        { label: "System" },
        { label: "Local AI Status" },
      ],
    };
  }
  const matched = ALL_NAV_ITEMS.find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
  );
  if (!matched) {
    return {
      title: "CrackLab",
      breadcrumbs: [{ label: "CrackLab", href: "/" }],
    };
  }
  if (matched.href === "/") {
    return {
      title: "Dashboard",
      breadcrumbs: [{ label: "CrackLab" }, { label: "Dashboard" }],
    };
  }
  const sectionLabel = matched.section
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return {
    title: matched.label,
    breadcrumbs: [
      { label: "CrackLab", href: "/" },
      { label: sectionLabel },
      { label: matched.label },
    ],
  };
}
