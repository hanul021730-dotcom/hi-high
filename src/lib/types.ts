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
  published?: boolean;
  type?: string;
  review?: string;
  author?: string;
  participants?: number;
  images?: string[];
  thumbnailUrl?: string;
  instagramUrl?: string;
  sourceUrl?: string;
  folderUrl?: string;
};

export type FinanceReport = { id: string; month: string; income: number; expense: number; balance: number; report: string; published: boolean };
export type StaffMember = { id: string; term: string; name: string; role: string; message: string; imageUrl: string; active: boolean };
export type HistoryItem = { id: string; year: string; text: string; order: number };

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
  bannerTitle: string;
  bannerSubtitle: string;
  memberCount: number;
  foundedYear: number;
  noticeOn: boolean;
  noticeText: string;
  noticeUrl: string;
  applicationUrl: string;
  instagramUrl: string;
  financeOn: boolean;
  currentTerm: string;
  departments: Department[];
  activities: Activity[];
  financeReports: FinanceReport[];
  staff: StaffMember[];
  history: HistoryItem[];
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
