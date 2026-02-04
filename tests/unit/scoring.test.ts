/**
 * Unit Tests: Trust Score Calculation
 * Tests the scoring algorithm with mock data
 */

import { describe, it, expect } from 'vitest';
import { calculateTrustScore, generateScoreSummary } from '../../src/scoring/trustScore.js';
import type { GitHubOrgMetrics } from '../../src/types/index.js';

// Helper to create metrics from mock repos
function createMetrics(
  repos: Array<{
    stars: number;
    forks: number;
    daysSinceLastPush: number;
    ageInDays: number;
    hasLicense: boolean;
    isFork: boolean;
    isArchived: boolean;
  }>,
  contributors: number = 5
): GitHubOrgMetrics {
  return {
    repos: repos.map((r, i) => ({
      owner: 'test-org',
      name: `repo-${i}`,
      fullName: `test-org/repo-${i}`,
      stars: r.stars,
      forks: r.forks,
      watchers: r.stars,
      openIssues: 10,
      createdAt: new Date(Date.now() - r.ageInDays * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - r.daysSinceLastPush * 24 * 60 * 60 * 1000).toISOString(),
      pushedAt: new Date(Date.now() - r.daysSinceLastPush * 24 * 60 * 60 * 1000).toISOString(),
      ageInDays: r.ageInDays,
      daysSinceLastPush: r.daysSinceLastPush,
      hasLicense: r.hasLicense,
      licenseName: r.hasLicense ? 'MIT' : null,
      hasReadme: true,
      isArchived: r.isArchived,
      isFork: r.isFork,
      size: 1000,
      defaultBranch: 'main',
      language: 'Solidity',
    })),
    aggregated: {
      totalRepos: repos.length,
      totalStars: repos.reduce((sum, r) => sum + r.stars, 0),
      totalForks: repos.reduce((sum, r) => sum + r.forks, 0),
      totalOpenIssues: repos.length * 10,
      avgRepoAge: repos.reduce((sum, r) => sum + r.ageInDays, 0) / repos.length,
      avgDaysSinceUpdate: repos.reduce((sum, r) => sum + r.daysSinceLastPush, 0) / repos.length,
      hasArchivedRepos: repos.some(r => r.isArchived),
      primaryLanguage: 'Solidity',
    },
    contributors: {
      totalContributors: contributors,
      topContributors: Array.from({ length: Math.min(5, contributors) }, (_, i) => ({
        login: `dev-${i}`,
        contributions: 100 - i * 10,
      })),
    },
  };
}

describe('Trust Score Calculation', () => {
  
  describe('Healthy Protocol', () => {
    it('should give high score to active, mature protocol', () => {
      const metrics = createMetrics([
        { stars: 3000, forks: 500, daysSinceLastPush: 2, ageInDays: 1000, hasLicense: true, isFork: false, isArchived: false },
        { stars: 1000, forks: 200, daysSinceLastPush: 5, ageInDays: 800, hasLicense: true, isFork: false, isArchived: false },
      ], 20);
      
      const score = calculateTrustScore(metrics);
      
      expect(score.overall).toBeGreaterThanOrEqual(80);
      expect(score.grade).toBe('A');
      expect(score.confidence).toBe('high');
      expect(score.flags).toHaveLength(0);
    });
    
    it('should have balanced breakdown scores', () => {
      const metrics = createMetrics([
        { stars: 2000, forks: 300, daysSinceLastPush: 3, ageInDays: 900, hasLicense: true, isFork: false, isArchived: false },
      ], 15);
      
      const score = calculateTrustScore(metrics);
      
      expect(score.breakdown.activity).toBeGreaterThanOrEqual(70);
      expect(score.breakdown.maturity).toBeGreaterThanOrEqual(70);
      expect(score.breakdown.community).toBeGreaterThanOrEqual(50);
      expect(score.breakdown.transparency).toBeGreaterThanOrEqual(70);
    });
  });
  
  describe('Abandoned Protocol', () => {
    it('should give low score to abandoned protocol', () => {
      const metrics = createMetrics([
        { stars: 50, forks: 10, daysSinceLastPush: 365, ageInDays: 500, hasLicense: false, isFork: false, isArchived: false },
      ], 1);
      
      const score = calculateTrustScore(metrics);
      
      expect(score.overall).toBeLessThan(50);
      expect(score.grade).toMatch(/[D-F]/);
      expect(score.flags).toContain('abandoned'); // 365 days > 180 = abandoned
      expect(score.flags).toContain('low_contributor_count');
      expect(score.flags).toContain('no_license');
    });
    
    it('should flag abandoned status (>180 days inactive)', () => {
      const metrics = createMetrics([
        { stars: 100, forks: 20, daysSinceLastPush: 200, ageInDays: 400, hasLicense: true, isFork: false, isArchived: false },
      ], 3);
      
      const score = calculateTrustScore(metrics);
      
      expect(score.flags).toContain('abandoned');
      expect(score.breakdown.activity).toBeLessThanOrEqual(30);
    });
  });
  
  describe('Suspicious Protocol', () => {
    it('should flag very new projects', () => {
      const metrics = createMetrics([
        { stars: 5, forks: 0, daysSinceLastPush: 1, ageInDays: 15, hasLicense: false, isFork: true, isArchived: false },
      ], 1);
      
      const score = calculateTrustScore(metrics);
      
      expect(score.flags).toContain('very_new_project');
      expect(score.flags).toContain('forked_repo_only');
      expect(score.flags).toContain('low_contributor_count');
      expect(score.flags).toContain('no_license');
      expect(score.overall).toBeLessThan(50); // Adjusted threshold
    });
  });
  
  describe('Archived Protocol', () => {
    it('should penalize archived repos', () => {
      const metrics = createMetrics([
        { stars: 500, forks: 100, daysSinceLastPush: 400, ageInDays: 1000, hasLicense: true, isFork: false, isArchived: true },
      ], 10);
      
      const score = calculateTrustScore(metrics);
      
      expect(score.flags).toContain('archived_repo');
      expect(score.breakdown.activity).toBeLessThan(50);
    });
  });
  
  describe('Edge Cases', () => {
    it('should handle null/empty metrics', () => {
      const score = calculateTrustScore(null);
      
      expect(score.overall).toBe(0);
      expect(score.grade).toBe('N/A');
      expect(score.confidence).toBe('low');
      expect(score.flags).toContain('no_github');
    });
    
    it('should handle empty repos array', () => {
      const metrics: GitHubOrgMetrics = {
        repos: [],
        aggregated: {
          totalRepos: 0,
          totalStars: 0,
          totalForks: 0,
          totalOpenIssues: 0,
          avgRepoAge: 0,
          avgDaysSinceUpdate: 0,
          hasArchivedRepos: false,
          primaryLanguage: null,
        },
      };
      
      const score = calculateTrustScore(metrics);
      
      expect(score.overall).toBe(0);
      expect(score.grade).toBe('N/A');
    });
  });
  
  describe('Score Summary', () => {
    it('should generate readable summary', () => {
      const metrics = createMetrics([
        { stars: 1000, forks: 100, daysSinceLastPush: 5, ageInDays: 500, hasLicense: true, isFork: false, isArchived: false },
      ], 10);
      
      const score = calculateTrustScore(metrics);
      const summary = generateScoreSummary(score);
      
      expect(summary).toContain('Trust Score:');
      expect(summary).toContain('Grade:');
      expect(summary).toContain('Activity:');
      expect(summary).toContain('Maturity:');
      expect(summary).toContain('Community:');
      expect(summary).toContain('Transparency:');
    });
  });
});
