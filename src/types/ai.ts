/**
 * AI Analysis Types
 * Types for AI-powered security analysis
 */

import type { DangerLevel } from './contracts.js';

// ============================================
// Vulnerability Detection
// ============================================

export type VulnerabilityCategory =
  | 'reentrancy'
  | 'access_control'
  | 'arithmetic'           // overflow/underflow
  | 'unchecked_return'
  | 'denial_of_service'
  | 'front_running'
  | 'oracle_manipulation'
  | 'flash_loan_attack'
  | 'signature_replay'
  | 'timestamp_dependency'
  | 'tx_origin'
  | 'delegatecall'
  | 'selfdestruct'
  | 'storage_collision'
  | 'logic_error'
  | 'other';

export interface Vulnerability {
  id: string;
  category: VulnerabilityCategory;
  severity: DangerLevel;
  
  // Location
  file: string | null;
  line: number | null;
  function: string | null;
  
  // Description
  title: string;
  description: string;
  recommendation: string;
  
  // Evidence
  codeSnippet: string | null;
  
  // Confidence
  confidence: 'high' | 'medium' | 'low';
  falsePositiveLikelihood: 'high' | 'medium' | 'low';
}

// ============================================
// Code Quality
// ============================================

export interface CodeQualityMetrics {
  // Complexity
  cyclomaticComplexity: number;
  linesOfCode: number;
  numberOfFunctions: number;
  numberOfContracts: number;
  
  // Best practices
  hasNatspec: boolean;
  natspecCoverage: number;  // 0-100%
  hasTests: boolean;
  
  // Dependencies
  usesOpenZeppelin: boolean;
  openZeppelinVersion: string | null;
  externalDependencies: string[];
  
  // Code quality score (0-100)
  qualityScore: number;
}

// ============================================
// Similarity Analysis
// ============================================

export interface ContractSimilarity {
  // Reference contract
  referenceContract: {
    name: string;
    address: string | null;
    category: 'audited' | 'exploited' | 'known_safe' | 'known_scam';
  };
  
  // Similarity metrics
  similarityScore: number;  // 0-100
  matchedFunctions: string[];
  matchedPatterns: string[];
  
  // Implications
  implication: 'positive' | 'negative' | 'neutral';
  notes: string;
}

// ============================================
// AI Audit Report
// ============================================

export interface AIAuditReport {
  // Contract info
  contractAddress: string;
  contractName: string | null;
  chain: string;
  
  // Analysis timestamp
  analyzedAt: string;
  analysisVersion: string;
  
  // Vulnerabilities
  vulnerabilities: Vulnerability[];
  vulnerabilitySummary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  
  // Code quality
  codeQuality: CodeQualityMetrics;
  
  // Similarity analysis
  similarities: ContractSimilarity[];
  
  // Overall assessment
  overallRisk: DangerLevel;
  aiScore: number;  // 0-100
  
  // LLM analysis (if used)
  llmAnalysis?: {
    model: string;
    summary: string;
    keyFindings: string[];
    recommendations: string[];
  };
  
  // Confidence
  analysisConfidence: 'high' | 'medium' | 'low';
  limitations: string[];
}

// ============================================
// Known Patterns Database
// ============================================

export interface ExploitPattern {
  id: string;
  name: string;
  category: VulnerabilityCategory;
  
  // Pattern detection
  signatures: string[];      // Function signatures
  bytecodePatterns: string[]; // Bytecode patterns to match
  
  // Known exploits
  knownExploits: Array<{
    protocol: string;
    date: string;
    lossUsd: number;
    txHash: string;
    chain: string;
  }>;
  
  // Detection
  description: string;
  howToDetect: string;
  howToFix: string;
}

// ============================================
// AI Analysis Configuration
// ============================================

export interface AIAnalysisConfig {
  // What to analyze
  enableVulnerabilityDetection: boolean;
  enableCodeQuality: boolean;
  enableSimilarityAnalysis: boolean;
  enableLLMReview: boolean;
  
  // LLM config
  llmProvider?: 'openai' | 'anthropic' | 'local';
  llmModel?: string;
  
  // Thresholds
  minConfidence: 'high' | 'medium' | 'low';
  reportThreshold: DangerLevel;  // Only report issues >= this level
  
  // Performance
  maxAnalysisTime: number;  // seconds
  cacheResults: boolean;
}
