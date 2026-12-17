import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Strictly parses a standard https://github.com/<owner>/<repo> URL.
 * Rejects arbitrary URLs, credentials in URLs, local paths, and command metacharacters.
 */
export function parseGithubRepoUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' || u.hostname !== 'github.com' || u.username || u.password) {
      return null;
    }
    const segments = u.pathname.replace(/\.git$/i, '').split('/').filter(Boolean);
    if (segments.length < 2) return null;
    const [owner, repo] = segments;
    if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
      return null;
    }
    return {
      owner,
      repo,
      canonicalUrl: `https://github.com/${owner}/${repo}`
    };
  } catch {
    return null;
  }
}

/**
 * Verifies GitHub repository accessibility & captures HEAD commit SHA, message & author
 * via GitHub REST API (or honest unverified status if offline / private without GITHUB_TOKEN).
 */
export async function verifyGithubRepositoryAccess({ repoUrl, branch = '', env = process.env }) {
  const parsed = parseGithubRepoUrl(repoUrl);
  if (!parsed) {
    return {
      ok: false,
      status: 400,
      error: 'Valid HTTPS GitHub repository URL required (e.g. https://github.com/owner/repo).'
    };
  }

  const token = String(env.GITHUB_TOKEN || '').trim();
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'KAVRON-Platform-Verifier/2.0'
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const repoResp = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, { headers });
    if (!repoResp.ok) {
      return {
        ok: true,
        parsed,
        accessVerified: false,
        verificationStatus: `GITHUB_API_${repoResp.status}`,
        message:
          repoResp.status === 404 || repoResp.status === 401
            ? 'Repository is private or unreachable without authorized GITHUB_TOKEN collaborator access.'
            : `GitHub returned HTTP ${repoResp.status}.`,
        branch: branch || 'main',
        commitSha: '',
        commitMessage: ''
      };
    }

    const repoData = await repoResp.json();
    const targetBranch = String(branch || repoData.default_branch || 'main').trim();
    const commitResp = await fetch(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/commits/${encodeURIComponent(targetBranch)}`,
      { headers }
    );

    let commitSha = '';
    let commitMessage = '';
    let commitDate = '';
    let commitAuthor = '';

    if (commitResp.ok) {
      const commitData = await commitResp.json();
      commitSha = String(commitData.sha || '');
      commitMessage = String(commitData.commit?.message || '').split('\n')[0];
      commitDate = String(commitData.commit?.author?.date || '');
      commitAuthor = String(commitData.commit?.author?.name || '');
    }

    return {
      ok: true,
      parsed,
      accessVerified: true,
      verificationStatus: 'VERIFIED',
      visibility: repoData.private ? 'private' : 'public',
      defaultBranch: repoData.default_branch || 'main',
      branch: targetBranch,
      commitSha,
      commitMessage,
      commitAuthor,
      commitDate
    };
  } catch (err) {
    return {
      ok: true,
      parsed,
      accessVerified: false,
      verificationStatus: 'NETWORK_UNAVAILABLE',
      message: `Live GitHub API check could not connect (${err?.message || 'network unavailable'}). Manual Admin verification required.`,
      branch: branch || 'main',
      commitSha: '',
      commitMessage: ''
    };
  }
}

/**
 * Executes a real GitHub Organization repository transfer OR commit-history-preserving import.
 * Never fabricates success when GITHUB_TOKEN / GITHUB_COMPANY_ORG are missing or permissions are insufficient.
 */
export async function transferRepositoryToCompany({
  sourceRepoUrl,
  targetRepoName = '',
  mode = 'IMPORT_PRESERVE_HISTORY',
  env = process.env
}) {
  const parsed = parseGithubRepoUrl(sourceRepoUrl);
  if (!parsed) {
    return { ok: false, status: 400, error: 'Invalid GitHub repository URL.' };
  }

  const githubToken = String(env.GITHUB_TOKEN || '').trim();
  const companyOrg = String(env.GITHUB_COMPANY_ORG || '').trim();

  if (!githubToken || !companyOrg) {
    return {
      ok: false,
      status: 503,
      transferStatus: 'PENDING_CONFIG',
      error:
        'Secure GitHub transfer requires server-side GITHUB_TOKEN and GITHUB_COMPANY_ORG environment variables. Cannot simulate repository ownership transfer.'
    };
  }

  const cleanTargetName = String(targetRepoName || `${parsed.repo}-company`).replace(/[^A-Za-z0-9_.-]/g, '-');
  const headers = {
    Authorization: `Bearer ${githubToken}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'KAVRON-Platform-Transfer/2.0'
  };

  if (mode === 'ORG_TRANSFER') {
    const transferResp = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/transfer`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ new_owner: companyOrg, new_name: cleanTargetName })
    });
    const body = await transferResp.json().catch(() => ({}));
    if (!transferResp.ok) {
      return {
        ok: false,
        status: transferResp.status,
        transferStatus: 'TRANSFER_FAILED',
        error: body.message || `GitHub transfer rejected with HTTP ${transferResp.status}.`
      };
    }
    return {
      ok: true,
      transferStatus: 'TRANSFERRED',
      companyRepoUrl: body.html_url || `https://github.com/${companyOrg}/${cleanTargetName}`,
      commitHistoryPreserved: true,
      mode: 'ORG_TRANSFER'
    };
  }

  // Mode 2: Create private company repository & perform full mirror push preserving full commit history
  const createResp = await fetch(`https://api.github.com/orgs/${encodeURIComponent(companyOrg)}/repos`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: cleanTargetName,
      private: true,
      description: `Company-owned repository imported from verified employee submission`
    })
  });
  const createBody = await createResp.json().catch(() => ({}));
  if (!createResp.ok && createResp.status !== 422) {
    return {
      ok: false,
      status: createResp.status,
      transferStatus: 'TRANSFER_FAILED',
      error: createBody.message || `Could not create target repository in ${companyOrg} (HTTP ${createResp.status}).`
    };
  }

  const os = await import('node:os');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const tmpDir = fs.mkdtempSync(path.join(os.default.tmpdir(), 'kavron-git-'));

  try {
    const srcWithAuth = `https://x-access-token:${githubToken}@github.com/${parsed.owner}/${parsed.repo}.git`;
    const dstWithAuth = `https://x-access-token:${githubToken}@github.com/${companyOrg}/${cleanTargetName}.git`;
    await execFileAsync('git', ['clone', '--mirror', srcWithAuth, tmpDir], { timeout: 60_000 });
    await execFileAsync('git', ['--git-dir', tmpDir, 'push', '--mirror', dstWithAuth], { timeout: 60_000 });
    const { stdout: shaOut } = await execFileAsync('git', ['--git-dir', tmpDir, 'rev-parse', 'HEAD'], { timeout: 10_000 });

    return {
      ok: true,
      transferStatus: 'IMPORTED',
      companyRepoUrl: `https://github.com/${companyOrg}/${cleanTargetName}`,
      companyCommitSha: String(shaOut || '').trim(),
      commitHistoryPreserved: true,
      mode: 'MIRROR_IMPORT'
    };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      transferStatus: 'TRANSFER_FAILED',
      error: `Mirror import failed: ${String(err?.message || 'git error').replace(githubToken, '***')}`
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      /* ignore cleanup errors */
    }
  }
}

/**
 * Triggers or queries a real Vercel deployment when VERCEL_TOKEN is configured.
 */
export async function verifyOrCreateVercelDeployment({
  projectName,
  githubOwner = '',
  githubRepo = '',
  branch = 'main',
  env = process.env
}) {
  const vercelToken = String(env.VERCEL_TOKEN || '').trim();
  const teamId = String(env.VERCEL_TEAM_ID || '').trim();

  if (!vercelToken) {
    return {
      ok: false,
      status: 503,
      error: 'VERCEL_TOKEN is not configured in server environment. Add VERCEL_TOKEN to automate company Vercel deployments.'
    };
  }

  const query = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
  const resp = await fetch(`https://api.vercel.com/v13/deployments${query}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${vercelToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: String(projectName || githubRepo || 'kavron-project').toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      target: 'production',
      gitSource: githubOwner && githubRepo ? { type: 'github', org: githubOwner, repo: githubRepo, ref: branch } : undefined
    })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      ok: false,
      status: resp.status,
      error: data?.error?.message || `Vercel API rejected deployment (HTTP ${resp.status}).`
    };
  }

  return {
    ok: true,
    deploymentId: data.id || '',
    previewUrl: data.url ? `https://${data.url}` : '',
    readyState: data.readyState || 'QUEUED'
  };
}
