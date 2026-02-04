/**
 * Mock GitHub API responses for testing
 * These allow testing without hitting the real API
 */

import type { GitHubApiRepo, GitHubApiContributor } from '../../src/types/index.js';

// ============================================
// Mock: Healthy Protocol (Aave-like)
// ============================================

export const MOCK_HEALTHY_REPOS: GitHubApiRepo[] = [
  {
    id: 1,
    name: 'protocol-v3',
    full_name: 'healthy-protocol/protocol-v3',
    owner: { login: 'healthy-protocol' },
    html_url: 'https://github.com/healthy-protocol/protocol-v3',
    description: 'Main protocol implementation',
    fork: false,
    created_at: '2020-01-15T00:00:00Z',
    updated_at: '2026-02-01T00:00:00Z',
    pushed_at: '2026-02-01T00:00:00Z',
    size: 15000,
    stargazers_count: 3500,
    watchers_count: 3500,
    language: 'Solidity',
    forks_count: 800,
    open_issues_count: 45,
    license: { key: 'mit', name: 'MIT License' },
    archived: false,
    default_branch: 'main',
  },
  {
    id: 2,
    name: 'protocol-v2',
    full_name: 'healthy-protocol/protocol-v2',
    owner: { login: 'healthy-protocol' },
    html_url: 'https://github.com/healthy-protocol/protocol-v2',
    description: 'Previous version',
    fork: false,
    created_at: '2019-06-01T00:00:00Z',
    updated_at: '2025-06-01T00:00:00Z',
    pushed_at: '2025-06-01T00:00:00Z',
    size: 12000,
    stargazers_count: 2000,
    watchers_count: 2000,
    language: 'Solidity',
    forks_count: 500,
    open_issues_count: 10,
    license: { key: 'mit', name: 'MIT License' },
    archived: false,
    default_branch: 'main',
  },
];

export const MOCK_HEALTHY_CONTRIBUTORS: GitHubApiContributor[] = [
  { login: 'dev1', contributions: 500 },
  { login: 'dev2', contributions: 350 },
  { login: 'dev3', contributions: 200 },
  { login: 'dev4', contributions: 150 },
  { login: 'dev5', contributions: 100 },
];

// ============================================
// Mock: Abandoned Protocol
// ============================================

export const MOCK_ABANDONED_REPOS: GitHubApiRepo[] = [
  {
    id: 100,
    name: 'old-defi',
    full_name: 'abandoned-project/old-defi',
    owner: { login: 'abandoned-project' },
    html_url: 'https://github.com/abandoned-project/old-defi',
    description: 'An old DeFi project',
    fork: false,
    created_at: '2021-03-01T00:00:00Z',
    updated_at: '2022-06-01T00:00:00Z',
    pushed_at: '2022-06-01T00:00:00Z', // Last push over 3 years ago
    size: 5000,
    stargazers_count: 50,
    watchers_count: 50,
    language: 'Solidity',
    forks_count: 10,
    open_issues_count: 25,
    license: null, // No license
    archived: false,
    default_branch: 'master',
  },
];

export const MOCK_ABANDONED_CONTRIBUTORS: GitHubApiContributor[] = [
  { login: 'solo-dev', contributions: 100 },
];

// ============================================
// Mock: Suspicious Protocol (Fork-only, new)
// ============================================

export const MOCK_SUSPICIOUS_REPOS: GitHubApiRepo[] = [
  {
    id: 200,
    name: 'quick-yield',
    full_name: 'anon-dev-2026/quick-yield',
    owner: { login: 'anon-dev-2026' },
    html_url: 'https://github.com/anon-dev-2026/quick-yield',
    description: '10000% APY guaranteed!!!',
    fork: true, // It's a fork
    created_at: '2026-01-20T00:00:00Z', // Very new
    updated_at: '2026-01-25T00:00:00Z',
    pushed_at: '2026-01-25T00:00:00Z',
    size: 1000,
    stargazers_count: 5,
    watchers_count: 5,
    language: 'Solidity',
    forks_count: 0,
    open_issues_count: 0,
    license: null,
    archived: false,
    default_branch: 'main',
  },
];

export const MOCK_SUSPICIOUS_CONTRIBUTORS: GitHubApiContributor[] = [
  { login: 'anon-dev-2026', contributions: 15 },
];

// ============================================
// Mock: Archived Protocol
// ============================================

export const MOCK_ARCHIVED_REPOS: GitHubApiRepo[] = [
  {
    id: 300,
    name: 'deprecated-protocol',
    full_name: 'old-team/deprecated-protocol',
    owner: { login: 'old-team' },
    html_url: 'https://github.com/old-team/deprecated-protocol',
    description: 'This project is no longer maintained',
    fork: false,
    created_at: '2020-01-01T00:00:00Z',
    updated_at: '2023-01-01T00:00:00Z',
    pushed_at: '2023-01-01T00:00:00Z',
    size: 8000,
    stargazers_count: 500,
    watchers_count: 500,
    language: 'Solidity',
    forks_count: 100,
    open_issues_count: 50,
    license: { key: 'gpl-3.0', name: 'GNU General Public License v3.0' },
    archived: true, // Archived!
    default_branch: 'main',
  },
];
