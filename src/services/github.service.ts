import { Octokit } from 'octokit';
import config from '../config/config.js';
import { HttpError } from '../helpers/httpError.js';

const MAX_FILE_CHARS = 40_000;

// Fail fast instead of silently waiting for the rate limit to reset.
const options = { throttle: { enabled: false }, retry: { enabled: false } };
const anonymous = new Octokit(options);
let octokit = config.githubPat
  ? new Octokit({ ...options, auth: config.githubPat })
  : anonymous;

const get = async (route: string, params: Record<string, unknown>) => {
  const client = octokit;
  try {
    return (await client.request(route, params)).data;
  } catch (error: any) {
    // Requests run in parallel, so check the client this one really used.
    if (error?.status !== 401 || client === anonymous) throw error;

    // Public repos work without a token, only with a lower limit (60/hour).
    console.warn('GITHUB_PAT was rejected, continuing without a token.');
    octokit = anonymous;
    return (await anonymous.request(route, params)).data;
  }
};

const toHttpError = (error: any, owner: string, repo: string) => {
  const status = error?.status;
  if (status === 404)
    return new HttpError(
      404,
      `Couldn't find ${owner}/${repo}. Check the link, and that the repository is public.`,
    );
  if (status === 409) return new HttpError(422, `${owner}/${repo} is empty.`);
  if (status === 403 || status === 429)
    return new HttpError(
      503,
      'GitHub is limiting our requests right now. Please try again later.',
    );
  console.error('GitHub error:', error);
  return new HttpError(502, "Couldn't reach GitHub. Please try again.");
};

export interface RepoFile {
  path: string;
  type: string;
  size?: number;
}

export const getRepoTree = async (owner: string, repo: string) => {
  try {
    const info: any = await get('GET /repos/{owner}/{repo}', { owner, repo });
    const data: any = await get(
      'GET /repos/{owner}/{repo}/git/trees/{tree_sha}',
      { owner, repo, tree_sha: info.default_branch, recursive: 'true' },
    );
    return data.tree as RepoFile[];
  } catch (error) {
    throw toHttpError(error, owner, repo);
  }
};

/** Notebooks are JSON full of images: keep only what the author wrote. */
export const notebookToText = (raw: string) => {
  try {
    return JSON.parse(raw)
      .cells.map((cell: any) => {
        const source = [cell.source].flat().join('');
        return cell.cell_type === 'code'
          ? `# --- code cell ---\n${source}`
          : source;
      })
      .join('\n\n');
  } catch {
    return raw;
  }
};

/** Returns null when the file can't be read, so one bad file never fails a chat. */
export const getFileContent = async (
  owner: string,
  repo: string,
  path: string,
) => {
  try {
    const data = await get('GET /repos/{owner}/{repo}/contents/{path}', {
      owner,
      repo,
      path,
      // The raw format also works for files above 1 MB.
      mediaType: { format: 'raw' },
    });
    if (typeof data !== 'string') return null;

    const text = path.endsWith('.ipynb') ? notebookToText(data) : data;
    return text.length > MAX_FILE_CHARS
      ? `${text.slice(0, MAX_FILE_CHARS)}\n[file truncated]`
      : text;
  } catch (error: any) {
    console.warn(`Could not read ${path}:`, error?.status ?? error);
    return null;
  }
};
