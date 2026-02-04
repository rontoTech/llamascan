/**
 * Final Report Types
 * Types for the comprehensive LlamaScan report
 */

import type { GitHubOrgMetrics, TrustScore as GitHubTrustScore } from './index.js';
import type { 
  ChainId, 
  ContractVerification, 
  PrivilegeAnalysis,
  DangerLevel 
} from './contracts.js';
import type { AIAuditReport } from './ai.js';

// ============================================
// Layer Scores
// ============================================

export interface SourceCodeScore {
  score: number;  // 0-100
  github: GitHubOrgMetrics | null;
  codeQuality: number;
  activityLevel: number;
  maturity: number;
}

export interface VerificationScore {
  score: number;  // 0-100
  totalContracts: number;
  verifiedContracts: number;
  verificationRate: number;
  allVerified: boolean;
  sourcifyVerified: number;
  bytecodeMatches: number;
}

export interface PrivilegeScore {
  score: number;  // 0-100
  
  // Proxy summary
  hasProxy: boolean;
  proxyContracts: number;
  upgradeableWithoutTimelock: number;
  
  // Owner summary
  eoaOwned: number;
  multisigOwned: number;
  daoOwned: number;
  renouncedOwnership: number;
  
  // Dangerous functions
  criticalFunctions: number;
  highRiskFunctions: number;
  
  // Mitigations
  hasTimelock: boolean;
  timelockDuration: number | null;  // seconds
  hasMultisig: boolean;
  multisigThreshold: string | null;  // e.g., "3/5"
}

export interface AIAuditScore {
  score: number;  // 0-100
  vulnerabilities: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  codeQualityScore: number;
  analysisConfidence: 'high' | 'medium' | 'low';
}

export interface OnChainBehaviorScore {
  score: number;  // 0-100
  contractAge: number;  // days
  adminActionsLast30d: number;
  adminActionsLast90d: number;
  suspiciousPatterns: number;
  tvlHistory: 'stable' | 'growing' | 'declining' | 'volatile' | 'unknown';
}

// ============================================
// Risk Flags
// ============================================

export interface RiskFlag {
  code: string;
  level: DangerLevel;
  category: 'source' | 'verification' | 'privileges' | 'ai' | 'onchain';
  title: string;
  message: string;
  details?: string;
  
  // For specific findings
  contract?: string;
  chain?: ChainId;
  function?: string;
}

// ============================================
// Final Report
// ============================================

export type OverallGrade = 'A' | 'B' | 'C' | 'D' | 'F' | 'N/A';
export type RiskLevel = 'SAFE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'UNKNOWN';

export interface LlamaScanReport {
  // ============================================
  // Protocol Info
  // ============================================
  protocol: {
    id: string;
    name: string;
    defillamaSlug?: string;
    website?: string;
    twitter?: string;
    description?: string;
  };
  
  // ============================================
  // Overall Assessment
  // ============================================
  overall: {
    score: number;            // 0-100
    grade: OverallGrade;      // A-F
    riskLevel: RiskLevel;     // SAFE to CRITICAL
    confidence: 'high' | 'medium' | 'low';
    recommendation: string;   // Human-readable summary
  };
  
  // ============================================
  // Layer Scores (5 layers)
  // ============================================
  layers: {
    sourceCode: SourceCodeScore;
    verification: VerificationScore;
    privileges: PrivilegeScore;
    aiAudit: AIAuditScore;
    onChainBehavior: OnChainBehaviorScore;
  };
  
  // ============================================
  // Detailed Analysis
  // ============================================
  details: {
    // GitHub analysis
    github: GitHubOrgMetrics | null;
    
    // Contract-by-contract analysis
    contracts: Array<{
      chain: ChainId;
      address: string;
      name: string | null;
      verification: ContractVerification;
      privileges: PrivilegeAnalysis;
      aiAudit: AIAuditReport | null;
    }>;
  };
  
  // ============================================
  // Risk Flags
  // ============================================
  flags: RiskFlag[];
  flagSummary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  
  // ============================================
  // Metadata
  // ============================================
  meta: {
    scannedAt: string;
    version: string;
    scanDurationMs: number;
    
    // Data completeness
    dataCompleteness: {
      hasGitHub: boolean;
      hasContracts: boolean;
      contractsAnalyzed: number;
      aiAnalysisRan: boolean;
      onChainAnalysisRan: boolean;
    };
    
    // Errors during scan
    errors: string[];
    warnings: string[];
  };
}

// ============================================
// Scoring Weights (Configurable)
// ============================================

export interface ScoringWeights {
  sourceCode: number;      // Default: 0.15
  verification: number;    // Default: 0.20
  privileges: number;      // Default: 0.30
  aiAudit: number;         // Default: 0.20
  onChainBehavior: number; // Default: 0.15
}

export const DEFAULT_WEIGHTS: ScoringWeights = {
  sourceCode: 0.15,
  verification: 0.20,
  privileges: 0.30,
  aiAudit: 0.20,
  onChainBehavior: 0.15,
};

// ============================================
// Report Generation Options
// ============================================

export interface ReportOptions {
  // What to analyze
  includeGitHub: boolean;
  includeContracts: boolean;
  includeAIAudit: boolean;
  includeOnChainAnalysis: boolean;
  
  // Chains to analyze
  chains: ChainId[];
  
  // Contract addresses (if known)
  contracts?: Array<{
    chain: ChainId;
    address: string;
    name?: string;
  }>;
  
  // GitHub identifiers
  github?: string[];
  
  // Scoring weights
  weights?: Partial<ScoringWeights>;
  
  // Output options
  verbose: boolean;
  outputFormat: 'json' | 'markdown' | 'html';
}
