/** Accepts any github.com repo link (deep links, ?tab=, #readme, .git, no protocol). */
export const extractGithubInfo = (url: string) => {
  const match = url
    .trim()
    .match(
      /^(?:(?:https?:\/\/|ssh:\/\/git@)?(?:www\.)?github\.com\/|git@github\.com:)([\w-]+)\/([\w.-]+)/i,
    );
  if (!match) return null;

  const repo = match[2].replace(/\.git$/, '');
  if (!repo || repo === '.' || repo === '..') return null;
  return { owner: match[1], repo };
};
