export interface OfficialDirectiveItem {
  id: string;
  message: string;
  tag: string;
  is_active: boolean;
  created_by?: string | null;
  created_at?: string;
}

export const DIRECTIVES_STORAGE_KEY = "ashoka_official_directives_v1";
export const DIRECTIVES_UPDATED_EVENT = "ashoka-directives-updated";

export const DIRECTIVE_TAG_PRESETS = [
  "Update",
  "Schedule",
  "Venue",
  "Discipline",
  "Eligibility & Dress Code",
  "Championship Rules",
] as const;

export const DEFAULT_OFFICIAL_DIRECTIVES: OfficialDirectiveItem[] = [
  {
    id: "notice-1",
    message:
      "Mandatory prescribed sports dress & valid college ID required for all events (Ref: Ashoka/SAC/Sports/2026-27/003).",
    tag: "Eligibility & Dress Code",
    is_active: true,
    created_by: "Sports Council",
  },
  {
    id: "notice-2",
    message:
      "Reporting Time: 30 mins prior for Track & Field; 15 mins prior for Football, Volleyball, Kho-Kho & Indoor games.",
    tag: "Discipline",
    is_active: true,
    created_by: "Sports Council",
  },
  {
    id: "notice-3",
    message:
      "All-Sports Medal Points: 1st (Gold) = 10 pts, 2nd (Silver) = 8 pts, 3rd (Bronze) = 5 pts across all sports (including Football & Cricket).",
    tag: "Championship Rules",
    is_active: true,
    created_by: "Sports Council",
  },
];
