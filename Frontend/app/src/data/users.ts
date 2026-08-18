import type { User } from "../types/loadpath";

export const JAMES_ID = "u-james";
export const PRIYA_ID = "u-priya";
export const MARCUS_ID = "u-marcus";
export const DANA_ID = "u-dana";

export const USERS: User[] = [
  {
    id: JAMES_ID,
    name: "James Hinsperger",
    email: "james.hinsperger@example.com",
    initials: "JH",
    color: "#5d5294",
    role: "engineer",
    title: "Structural EIT",
  },
  {
    id: PRIYA_ID,
    name: "Priya Anand",
    email: "priya.anand@example.com",
    initials: "PA",
    color: "#4a6b8a",
    role: "engineer",
    title: "Structural Engineer",
  },
  {
    id: MARCUS_ID,
    name: "Marcus Cole",
    email: "marcus.cole@example.com",
    initials: "MC",
    color: "#7a5b46",
    role: "engineer",
    title: "Structural Engineer",
  },
  {
    id: DANA_ID,
    name: "Dana Whitfield",
    email: "dana.whitfield@example.com",
    initials: "DW",
    color: "#4f6f5c",
    role: "engineer",
    title: "CAD / Detailing",
  },
];

export const CURRENT_USER_ID = JAMES_ID;
