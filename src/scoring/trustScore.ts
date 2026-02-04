/**
 * Trust Score Calculator
 * Computes trust scores from GitHub metrics
 * 
 * Methodology:
 * - Activity (25%): Recent commits, update frequency
 * - Maturity (25%): Project age, stability
 * - Community (25%): Stars, forks, contributors
 * - Transparency (25%): License, documentation, issue handling
 */

import type {
  GitHubOrgMetrics,
  TrustScore,
  TrustScoreBreakdown,
  TrustFlag,
  TrustGrade,
} from '../types/index.js';

// Scoring weights
const WEIGHTS = {
  activity: 0.25,
  maturity: 0.25,
  community: 0.25,
  transparency: 0.25,
};

// Thresholds for scoring
const THRESHOLDS = {
  // Activity
  DAYS_INACTIVE_WARNING: 30,
  DAYS_INACTIVE_CRITICAL: 90,
  DAYS_ABANDONED: 180,
  
  // Maturity
  DAYS_VERY_NEW: 30,
  DAYS_NEW: 90,
  DAYS_ESTABLISHED: 365,
  DAYS_MATURE: 730, // 2 years
  
  // Community
  STARS_LOW: 10,
  STARS_MEDIUM: 100,
  STARS_HIGH: 1000,
  CONTRIBUTORS_LOW: 2,
  CONTRIBUTORS_MEDIUM: 5,
  CONTRIBUTORS_HIGH: 20,
  
  // Score thresholds for grades
  GRADE_A: 80,
  GRADE_B: 65,
  GRADE_C: 50,
  GRADE_D: 35,
};

/**
 * Calculate activity score (0-100)
 * Based on how recently and frequently the project is updated
 */
function calculateActivityScore(metrics: GitHubOrgMetrics): number {
  if (metrics.repos.length === 0) return 0;
  
  // Get the most recently updated repo
  const mostRecentPush = Math.min(...metrics.repos.map(r => r.daysSinceLastPush));
  
  let score = 100;
  
  // Penalize based on days since last push
  if (mostRecentPush > THRESHOLDS.DAYS_ABANDONED) {
    score = 10;
  } else if (mostRecentPush > THRESHOLDS.DAYS_INACTIVE_CRITICAL) {
    score = 30;
  } else if (mostRecentPush > THRESHOLDS.DAYS_INACTIVE_WARNING) {
    score = 60;
  } else if (mostRecentPush > 7) {
    score = 80;
  }
  
  // Bonus for multiple active repos
  const activeRepos = metrics.repos.filter(r => r.daysSinceLastPush < 30).length;
  if (activeRepos > 3) score = Math.min(100, score + 10);
  
  // Penalty for archived repos
  if (metrics.aggregated.hasArchivedRepos) {
    score = Math.max(0, score - 10);
  }
  
  return Math.round(score);
}

/**
 * Calculate maturity score (0-100)
 * Based on project age and stability
 */
function calculateMaturityScore(metrics: GitHubOrgMetrics): number {
  if (metrics.repos.length === 0) return 0;
  
  // Use the oldest non-fork repo
  const nonForkRepos = metrics.repos.filter(r => !r.isFork);
  if (nonForkRepos.length === 0) return 20; // Only forks
  
  const oldestRepo = Math.max(...nonForkRepos.map(r => r.ageInDays));
  
  let score: number;
  
  if (oldestRepo >= THRESHOLDS.DAYS_MATURE) {
    score = 100;
  } else if (oldestRepo >= THRESHOLDS.DAYS_ESTABLISHED) {
    score = 80;
  } else if (oldestRepo >= THRESHOLDS.DAYS_NEW) {
    score = 60;
  } else if (oldestRepo >= THRESHOLDS.DAYS_VERY_NEW) {
    score = 40;
  } else {
    score = 20;
  }
  
  // Bonus for consistent history (not just old and abandoned)
  const avgDaysSinceUpdate = metrics.aggregated.avgDaysSinceUpdate;
  if (oldestRepo > 365 && avgDaysSinceUpdate < 30) {
    score = Math.min(100, score + 10);
  }
  
  return Math.round(score);
}

/**
 * Calculate community score (0-100)
 * Based on stars, forks, and contributors
 */
function calculateCommunityScore(metrics: GitHubOrgMetrics): number {
  if (metrics.repos.length === 0) return 0;
  
  const { totalStars, totalForks } = metrics.aggregated;
  const contributors = metrics.contributors?.totalContributors ?? 0;
  
  let score = 0;
  
  // Stars component (max 40 points)
  if (totalStars >= THRESHOLDS.STARS_HIGH) {
    score += 40;
  } else if (totalStars >= THRESHOLDS.STARS_MEDIUM) {
    score += 30;
  } else if (totalStars >= THRESHOLDS.STARS_LOW) {
    score += 20;
  } else if (totalStars > 0) {
    score += 10;
  }
  
  // Forks component (max 30 points)
  if (totalForks >= 100) {
    score += 30;
  } else if (totalForks >= 20) {
    score += 20;
  } else if (totalForks >= 5) {
    score += 10;
  } else if (totalForks > 0) {
    score += 5;
  }
  
  // Contributors component (max 30 points)
  if (contributors >= THRESHOLDS.CONTRIBUTORS_HIGH) {
    score += 30;
  } else if (contributors >= THRESHOLDS.CONTRIBUTORS_MEDIUM) {
    score += 20;
  } else if (contributors >= THRESHOLDS.CONTRIBUTORS_LOW) {
    score += 10;
  } else if (contributors > 0) {
    score += 5;
  }
  
  return Math.round(score);
}

/**
 * Calculate transparency score (0-100)
 * Based on license, documentation, and openness
 */
function calculateTransparencyScore(metrics: GitHubOrgMetrics): number {
  if (metrics.repos.length === 0) return 0;
  
  let score = 50; // Base score
  
  // License (max +25)
  const hasLicense = metrics.repos.some(r => r.hasLicense);
  if (hasLicense) {
    score += 25;
  }
  
  // Multiple repos with licenses (+10)
  const licensedRepos = metrics.repos.filter(r => r.hasLicense).length;
  if (licensedRepos > 1) {
    score += 10;
  }
  
  // Open issues being tracked (+10)
  if (metrics.aggregated.totalOpenIssues > 0) {
    score += 10;
  }
  
  // Penalty for all repos being forks (-20)
  const allForks = metrics.repos.every(r => r.isFork);
  if (allForks) {
    score -= 20;
  }
  
  // Penalty for no description/readme would go here
  // (would need additional API calls to check)
  
  return Math.min(100, Math.max(0, Math.round(score)));
}

/**
 * Detect trust flags (warnings)
 */
function detectFlags(metrics: GitHubOrgMetrics | null): TrustFlag[] {
  const flags: TrustFlag[] = [];
  
  if (!metrics || metrics.repos.length === 0) {
    flags.push('no_github');
    return flags;
  }
  
  // Check for archived repos
  if (metrics.repos.every(r => r.isArchived)) {
    flags.push('archived_repo');
  }
  
  // Check activity
  const mostRecentPush = Math.min(...metrics.repos.map(r => r.daysSinceLastPush));
  if (mostRecentPush > THRESHOLDS.DAYS_ABANDONED) {
    flags.push('abandoned');
  } else if (mostRecentPush > THRESHOLDS.DAYS_INACTIVE_CRITICAL) {
    flags.push('no_recent_activity');
  }
  
  // Check maturity
  const oldestRepo = Math.max(...metrics.repos.map(r => r.ageInDays));
  if (oldestRepo < THRESHOLDS.DAYS_VERY_NEW) {
    flags.push('very_new_project');
  }
  
  // Check contributors
  const contributors = metrics.contributors?.totalContributors ?? 0;
  if (contributors < THRESHOLDS.CONTRIBUTORS_LOW) {
    flags.push('low_contributor_count');
  }
  
  // Check license
  if (!metrics.repos.some(r => r.hasLicense)) {
    flags.push('no_license');
  }
  
  // Check if all repos are forks
  if (metrics.repos.every(r => r.isFork)) {
    flags.push('forked_repo_only');
  }
  
  return flags;
}

/**
 * Convert score to letter grade
 */
function scoreToGrade(score: number): TrustGrade {
  if (score >= THRESHOLDS.GRADE_A) return 'A';
  if (score >= THRESHOLDS.GRADE_B) return 'B';
  if (score >= THRESHOLDS.GRADE_C) return 'C';
  if (score >= THRESHOLDS.GRADE_D) return 'D';
  return 'F';
}

/**
 * Determine confidence level based on data completeness
 */
function determineConfidence(metrics: GitHubOrgMetrics | null): 'high' | 'medium' | 'low' {
  if (!metrics || metrics.repos.length === 0) return 'low';
  
  let dataPoints = 0;
  
  // Check what data we have
  if (metrics.repos.length > 0) dataPoints++;
  if (metrics.aggregated.totalStars > 0) dataPoints++;
  if (metrics.contributors && metrics.contributors.totalContributors > 0) dataPoints++;
  if (metrics.repos.some(r => r.hasLicense)) dataPoints++;
  
  if (dataPoints >= 4) return 'high';
  if (dataPoints >= 2) return 'medium';
  return 'low';
}

/**
 * Calculate complete trust score from GitHub metrics
 */
export function calculateTrustScore(metrics: GitHubOrgMetrics | null): TrustScore {
  // Handle missing data
  if (!metrics || metrics.repos.length === 0) {
    return {
      overall: 0,
      grade: 'N/A',
      breakdown: {
        activity: 0,
        maturity: 0,
        community: 0,
        transparency: 0,
      },
      flags: ['no_github'],
      confidence: 'low',
    };
  }
  
  // Calculate component scores
  const breakdown: TrustScoreBreakdown = {
    activity: calculateActivityScore(metrics),
    maturity: calculateMaturityScore(metrics),
    community: calculateCommunityScore(metrics),
    transparency: calculateTransparencyScore(metrics),
  };
  
  // Calculate weighted overall score
  const overall = Math.round(
    breakdown.activity * WEIGHTS.activity +
    breakdown.maturity * WEIGHTS.maturity +
    breakdown.community * WEIGHTS.community +
    breakdown.transparency * WEIGHTS.transparency
  );
  
  // Detect flags
  const flags = detectFlags(metrics);
  
  // Determine grade and confidence
  const grade = scoreToGrade(overall);
  const confidence = determineConfidence(metrics);
  
  return {
    overall,
    grade,
    breakdown,
    flags,
    confidence,
  };
}

/**
 * Generate human-readable summary of trust score
 */
export function generateScoreSummary(score: TrustScore): string {
  const lines: string[] = [];
  
  lines.push(`Trust Score: ${score.overall}/100 (Grade: ${score.grade})`);
  lines.push(`Confidence: ${score.confidence}`);
  lines.push('');
  lines.push('Breakdown:');
  lines.push(`  Activity:     ${score.breakdown.activity}/100`);
  lines.push(`  Maturity:     ${score.breakdown.maturity}/100`);
  lines.push(`  Community:    ${score.breakdown.community}/100`);
  lines.push(`  Transparency: ${score.breakdown.transparency}/100`);
  
  if (score.flags.length > 0) {
    lines.push('');
    lines.push('Flags:');
    for (const flag of score.flags) {
      lines.push(`  ⚠️  ${flag.replace(/_/g, ' ')}`);
    }
  }
  
  return lines.join('\n');
}
