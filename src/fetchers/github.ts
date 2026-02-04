/**
 * GitHub Fetcher
 * Fetches repository and activity metrics from GitHub API
 * 
 * Rate limits (unauthenticated): 60 requests/hour
 * Rate limits (authenticated): 5000 requests/hour
 */

import type {
  GitHubRepoMetrics,
  GitHubOrgMetrics,
  GitHubContributorStats,
  GitHubApiRepo,
  GitHubApiContributor,
} from '../types/index.js';

const GITHUB_API_BASE = 'https://api.github.com';

interface FetchOptions {
  token?: string;
}

/**
 * Parse GitHub URL or identifier to get owner and repo
 * Handles:
 * - "owner" (org only)
 * - "owner/repo"
 * - "https://github.com/owner/repo"
 */
export function parseGitHubIdentifier(input: string): { owner: string; repo?: string } {
  // Remove trailing slashes and .git
  let cleaned = input.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  
  // Handle full URLs
  const urlMatch = cleaned.match(/github\.com\/([^\/]+)(?:\/([^\/]+))?/);
  if (urlMatch) {
    return {
      owner: urlMatch[1],
      repo: urlMatch[2] || undefined,
    };
  }
  
  // Handle owner/repo format
  if (cleaned.includes('/')) {
    const [owner, repo] = cleaned.split('/');
    return { owner, repo };
  }
  
  // Just owner/org name
  return { owner: cleaned };
}

/**
 * Make authenticated request to GitHub API
 */
async function githubFetch<T>(endpoint: string, options?: FetchOptions): Promise<T> {
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github.v3+json',
    'User-Agent': 'LlamaScan/1.0',
  };
  
  if (options?.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  
  const response = await fetch(`${GITHUB_API_BASE}${endpoint}`, { headers });
  
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`GitHub resource not found: ${endpoint}`);
    }
    if (response.status === 403) {
      const rateLimitRemaining = response.headers.get('X-RateLimit-Remaining');
      if (rateLimitRemaining === '0') {
        const resetTime = response.headers.get('X-RateLimit-Reset');
        throw new Error(`GitHub rate limit exceeded. Resets at: ${new Date(Number(resetTime) * 1000).toISOString()}`);
      }
    }
    throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
  }
  
  return response.json() as Promise<T>;
}

/**
 * Calculate days between two dates
 */
function daysBetween(date1: string | Date, date2: string | Date = new Date()): number {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Fetch single repository metrics
 */
export async function fetchRepoMetrics(
  owner: string,
  repo: string,
  options?: FetchOptions
): Promise<GitHubRepoMetrics> {
  const data = await githubFetch<GitHubApiRepo>(`/repos/${owner}/${repo}`, options);
  
  const now = new Date();
  
  return {
    owner: data.owner.login,
    name: data.name,
    fullName: data.full_name,
    
    stars: data.stargazers_count,
    forks: data.forks_count,
    watchers: data.watchers_count,
    openIssues: data.open_issues_count,
    
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    pushedAt: data.pushed_at,
    ageInDays: daysBetween(data.created_at, now),
    daysSinceLastPush: daysBetween(data.pushed_at, now),
    
    hasLicense: data.license !== null,
    licenseName: data.license?.name ?? null,
    hasReadme: true, // Assume true, would need separate API call to verify
    isArchived: data.archived,
    isFork: data.fork,
    
    size: data.size,
    defaultBranch: data.default_branch,
    language: data.language,
  };
}

/**
 * Fetch all repositories for an organization/user
 */
export async function fetchOrgRepos(
  owner: string,
  options?: FetchOptions
): Promise<GitHubApiRepo[]> {
  const repos: GitHubApiRepo[] = [];
  let page = 1;
  const perPage = 100;
  
  while (true) {
    // Try org endpoint first, fall back to user
    let data: GitHubApiRepo[];
    try {
      data = await githubFetch<GitHubApiRepo[]>(
        `/orgs/${owner}/repos?per_page=${perPage}&page=${page}&sort=updated`,
        options
      );
    } catch (error) {
      // Fall back to user repos
      data = await githubFetch<GitHubApiRepo[]>(
        `/users/${owner}/repos?per_page=${perPage}&page=${page}&sort=updated`,
        options
      );
    }
    
    repos.push(...data);
    
    if (data.length < perPage) break;
    page++;
    
    // Safety limit
    if (page > 10) break;
  }
  
  return repos;
}

/**
 * Fetch contributor stats for a repo
 */
export async function fetchContributorStats(
  owner: string,
  repo: string,
  options?: FetchOptions
): Promise<GitHubContributorStats> {
  try {
    const contributors = await githubFetch<GitHubApiContributor[]>(
      `/repos/${owner}/${repo}/contributors?per_page=10`,
      options
    );
    
    return {
      totalContributors: contributors.length,
      topContributors: contributors.slice(0, 5).map(c => ({
        login: c.login,
        contributions: c.contributions,
      })),
    };
  } catch (error) {
    return {
      totalContributors: 0,
      topContributors: [],
    };
  }
}

/**
 * Fetch complete metrics for a GitHub org/user
 */
export async function fetchGitHubMetrics(
  identifier: string,
  options?: FetchOptions
): Promise<GitHubOrgMetrics> {
  const { owner, repo } = parseGitHubIdentifier(identifier);
  
  let repos: GitHubRepoMetrics[];
  
  if (repo) {
    // Single repo specified
    const repoMetrics = await fetchRepoMetrics(owner, repo, options);
    repos = [repoMetrics];
  } else {
    // Fetch all org repos
    const rawRepos = await fetchOrgRepos(owner, options);
    repos = rawRepos.map(data => ({
      owner: data.owner.login,
      name: data.name,
      fullName: data.full_name,
      stars: data.stargazers_count,
      forks: data.forks_count,
      watchers: data.watchers_count,
      openIssues: data.open_issues_count,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
      pushedAt: data.pushed_at,
      ageInDays: daysBetween(data.created_at),
      daysSinceLastPush: daysBetween(data.pushed_at),
      hasLicense: data.license !== null,
      licenseName: data.license?.name ?? null,
      hasReadme: true,
      isArchived: data.archived,
      isFork: data.fork,
      size: data.size,
      defaultBranch: data.default_branch,
      language: data.language,
    }));
  }
  
  // Filter out forks for aggregation (but keep them in repos list)
  const nonForkRepos = repos.filter(r => !r.isFork);
  
  // Calculate aggregated metrics
  const totalStars = repos.reduce((sum, r) => sum + r.stars, 0);
  const totalForks = repos.reduce((sum, r) => sum + r.forks, 0);
  const totalOpenIssues = repos.reduce((sum, r) => sum + r.openIssues, 0);
  
  const avgRepoAge = repos.length > 0
    ? repos.reduce((sum, r) => sum + r.ageInDays, 0) / repos.length
    : 0;
  
  const avgDaysSinceUpdate = repos.length > 0
    ? repos.reduce((sum, r) => sum + r.daysSinceLastPush, 0) / repos.length
    : 0;
  
  // Find primary language
  const languageCounts = new Map<string, number>();
  for (const repo of nonForkRepos) {
    if (repo.language) {
      languageCounts.set(repo.language, (languageCounts.get(repo.language) || 0) + 1);
    }
  }
  let primaryLanguage: string | null = null;
  let maxCount = 0;
  for (const [lang, count] of languageCounts) {
    if (count > maxCount) {
      maxCount = count;
      primaryLanguage = lang;
    }
  }
  
  // Fetch contributor stats for main repo (most stars)
  let contributors: GitHubContributorStats | undefined;
  if (repos.length > 0) {
    const mainRepo = [...repos].sort((a, b) => b.stars - a.stars)[0];
    contributors = await fetchContributorStats(mainRepo.owner, mainRepo.name, options);
  }
  
  return {
    repos,
    aggregated: {
      totalRepos: repos.length,
      totalStars,
      totalForks,
      totalOpenIssues,
      avgRepoAge: Math.round(avgRepoAge),
      avgDaysSinceUpdate: Math.round(avgDaysSinceUpdate),
      hasArchivedRepos: repos.some(r => r.isArchived),
      primaryLanguage,
    },
    contributors,
  };
}

/**
 * Check GitHub API rate limit status
 */
export async function checkRateLimit(options?: FetchOptions): Promise<{
  limit: number;
  remaining: number;
  resetAt: Date;
}> {
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github.v3+json',
    'User-Agent': 'LlamaScan/1.0',
  };
  
  if (options?.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  
  const response = await fetch(`${GITHUB_API_BASE}/rate_limit`, { headers });
  const data = await response.json() as {
    rate: { limit: number; remaining: number; reset: number };
  };
  
  return {
    limit: data.rate.limit,
    remaining: data.rate.remaining,
    resetAt: new Date(data.rate.reset * 1000),
  };
}
