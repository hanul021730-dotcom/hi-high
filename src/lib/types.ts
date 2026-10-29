export type Activity = {
  id: string;
  title: string;
  date: string;
  time: string;
  place: string;
  department: string;
  description: string;
  capacity: number;
  status: "open" | "closed";
};

export type LedgerEntry = {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  public: boolean;
};

export type LinkItem = { id: string; title: string; description: string; url: string };
export type Member = { id: string; name: string; department: string; points: number };
export type Department = { id: string; name: string; description: string; color: string };

export type SiteData = {
  siteName: string;
  tagline: string;
  introduction: string;
  contactEmail: string;
  heroNotice: string;
  departments: Department[];
  activities: Activity[];
  ledger: LedgerEntry[];
  members: Member[];
  forms: LinkItem[];
  docs: LinkItem[];
  externalLinks: LinkItem[];
};

export type Application = {
  id: number;
  activityId: string;
  activityTitle: string;
  applicantName: string;
  contact: string;
  note: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
};
