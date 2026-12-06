export type SecurityMode = 'defensive' | 'offensive';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export type CodeLanguage = 'Python' | 'JavaScript' | 'Java' | 'C';

export type FindingStatus = 'Open' | 'Fixed' | 'Ignored';

export interface Finding {
  id: string;
  line: number;
  endLine?: number;
  title: string;
  severity: Severity;
  cweId: string;
  cweName: string;
  owaspCategory: string;
  owaspUrl: string;
  status: FindingStatus;
  summary: string;
  // Defensive fields
  defensiveExplanation: string;
  fixGuidance: string;
  vulnerableSnippet: string;
  fixedSnippet: string;
  // Offensive fields (educational, non-weaponized)
  attackGoal: string;
  attackPath: string[];
  impact: string;
  likelihood: 'High' | 'Medium' | 'Low';
  exploitability: 'Trivial' | 'Moderate' | 'Complex';
  mitreAttack: string;
  riskIfUnfixed: string;
  safePocIdea: string;
}

export interface ScanSample {
  id: string;
  title: string;
  filename: string;
  language: CodeLanguage;
  description: string;
  code: string;
  findings: Finding[];
  date: string;
  author: string;
}

export interface JumpBackItem {
  id: string;
  type: 'scan' | 'generation' | 'chat';
  title: string;
  language: CodeLanguage | 'Multi';
  author: string;
  date: string;
  topSeverity: Severity | 'Clean';
  score?: number;
  sampleId?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  route: string;
  completed: boolean;
}

export interface RecentSidebarItem {
  id: string;
  title: string;
  type: 'scan' | 'generation';
  route: string;
  sampleId?: string;
}

