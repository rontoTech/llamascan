/**
 * LlamaScan Types
 * Comprehensive trust & security scoring system for DeFi protocols
 */

// Re-export all types
export * from './contracts.js';
export * from './ai.js';
export * from './report.js';

// ============================================
// GitHub Metrics
// ============================================

export interface GitHubRepoMetrics {
  owner: string;
  name: string;
  fullName: string;
  
  // Basic info
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  
  // Activity
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  ageInDays: number;
  daysSinceLastPush: number;
  
  // Health indicators
  hasLicense: boolean;
  licenseName: string | null;
  hasReadme: boolean;
  isArchived: boolean;
  isFork: boolean;
  
  // Size
  size: number; // KB
  defaultBranch: string;
  
  // Language
  language: string | null;
}

export interface GitHubContributorStats {
  totalContributors: number;
  topContributors: Array<{
    login: string;
    contributions: number;
  }>;
}

export interface GitHubActivityMetrics {
  // Commit activity (last 52 weeks)
  totalCommitsLastYear: number;
  avgCommitsPerWeek: number;
  activeWeeksLastYear: number;
  
  // Recent activity
  commitsLast30Days: number;
  commitsLast7Days: number;
}

export interface GitHubOrgMetrics {
  repos: GitHubRepoMetrics[];
  aggregated: {
    totalRepos: number;
    totalStars: number;
    totalForks: number;
    totalOpenIssues: number;
    avgRepoAge: number;
    avgDaysSinceUpdate: number;
    hasArchivedRepos: boolean;
    primaryLanguage: string | null;
  };
  contributors?: GitHubContributorStats;
  activity?: GitHubActivityMetrics;
}

// ============================================
// Trust Score
// ============================================

export type TrustFlag = 
  | 'no_github'
  | 'archived_repo'
  | 'no_recent_activity'
  | 'very_new_project'
  | 'low_contributor_count'
  | 'no_license'
  | 'forked_repo_only'
  | 'abandoned';

export type TrustGrade = 'A' | 'B' | 'C' | 'D' | 'F' | 'N/A';

export interface TrustScoreBreakdown {
  activity: number;      // 0-100: How active is development?
  maturity: number;      // 0-100: How established is the project?
  community: number;     // 0-100: Stars, forks, contributors
  transparency: number;  // 0-100: License, readme, open issues handled
}

export interface TrustScore {
  overall: number;       // 0-100
  grade: TrustGrade;
  breakdown: TrustScoreBreakdown;
  flags: TrustFlag[];
  confidence: 'high' | 'medium' | 'low';
}

// ============================================
// Protocol & Report
// ============================================

export interface ProtocolInput {
  id: string;
  name: string;
  github?: string[];     // GitHub org or repo URLs
  defillamaSlug?: string;
}

export interface ContractAnalysisResult {
  address: string;
  chain: import('./contracts.js').ChainId;
  verification: import('./contracts.js').ContractVerification;
  privileges: import('./contracts.js').PrivilegeAnalysis | null;
}

export interface LlamaScanReport {
  protocol: {
    id: string;
    name: string;
    defillamaSlug?: string;
  };
  
  // Data sources
  github: GitHubOrgMetrics | null;
  
  // Contract analysis (optional)
  contracts?: ContractAnalysisResult[];
  
  // Computed score
  trustScore: TrustScore;
  
  // Metadata
  meta: {
    scannedAt: string;
    version: string;
    scanDurationMs: number;
    errors: string[];
  };
}

// ============================================
// API Response Types (GitHub)
// ============================================

export interface GitHubApiRepo {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
  };
  html_url: string;
  description: string | null;
  fork: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  size: number;
  stargazers_count: number;
  watchers_count: number;
  language: string | null;
  forks_count: number;
  open_issues_count: number;
  license: {
    key: string;
    name: string;
  } | null;
  archived: boolean;
  default_branch: string;
}

export interface GitHubApiContributor {
  login: string;
  contributions: number;
}

export interface GitHubApiCommitActivity {
  days: number[];
  total: number;
  week: number;
}
