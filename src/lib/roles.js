import {
  LayoutDashboard,
  FolderKanban,
  Inbox,
  ShoppingCart,
  Wallet,
  Boxes,
  ShieldCheck,
  ClipboardList,
  AlertTriangle,
  ListChecks,
  MessagesSquare,
  FolderLock,
  Users,
  ScrollText,
} from "lucide-react";

export const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Command Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Operations",
    items: [
      { to: "/projects", label: "Projects", icon: FolderKanban },
      { to: "/requests", label: "Requests & Approvals", icon: Inbox },
      { to: "/procurement", label: "Procurement", icon: ShoppingCart },
      { to: "/finance", label: "Finance & Expenses", icon: Wallet },
      { to: "/inventory", label: "Inventory & Equipment", icon: Boxes },
    ],
  },
  {
    label: "Internal Audit",
    items: [
      { to: "/audit", label: "Audit Control Center", icon: ShieldCheck },
      { to: "/audit/engagements", label: "Engagements", icon: ClipboardList },
      { to: "/audit/risks", label: "Risk Register", icon: AlertTriangle },
      { to: "/audit/findings", label: "Findings Register", icon: ScrollText },
      { to: "/audit/actions", label: "Corrective Actions", icon: ListChecks },
    ],
  },
  {
    label: "Company",
    items: [
      { to: "/messages", label: "Communication", icon: MessagesSquare },
      { to: "/documents", label: "Documents", icon: FolderLock },
      { to: "/staff", label: "Employees & Access", icon: Users },
      { to: "/audit-logs", label: "System Audit Logs", icon: ScrollText },
    ],
  },
];

export const JOB_ROLES = [
  "System Administrator",
  "Company Owner / CEO",
  "General Manager",
  "Internal Audit Manager",
  "Internal Auditor",
  "Finance Manager",
  "Accountant",
  "Procurement Manager",
  "Project Manager",
  "Site Engineer",
  "Warehouse Officer",
  "Employee",
];

export const CAN_APPROVE = [
  "Company Owner / CEO",
  "General Manager",
  "Finance Manager",
  "Procurement Manager",
  "System Administrator",
];

export const CAN_AUDIT = ["Internal Audit Manager", "Internal Auditor"];

export function isAdmin(user) {
  return user?.role === "admin";
}

export function jobRole(user) {
  return user?.job_role || (user?.role === "admin" ? "System Administrator" : "Employee");
}

export function canApprove(user) {
  return isAdmin(user) || CAN_APPROVE.includes(jobRole(user));
}

export function canAudit(user) {
  return isAdmin(user) || CAN_AUDIT.includes(jobRole(user));
}