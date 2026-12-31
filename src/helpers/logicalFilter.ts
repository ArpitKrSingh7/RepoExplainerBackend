const CODE_EXTENSIONS = new Set(
  (
    'ts tsx js jsx mjs cjs vue svelte astro py ipynb rs go java kt kts scala ' +
    'groovy c h cc cpp hpp cs m mm swift dart rb php pl lua r jl ex exs erl ' +
    'hs clj ml fs sh bash ps1 sql graphql proto prisma sol tf html css scss ' +
    'sass less json toml yaml yml xml gradle md mdx rst'
  ).split(' '),
);

const CODE_FILENAMES = new Set([
  'dockerfile',
  'makefile',
  'cmakelists.txt',
  'requirements.txt',
  'gemfile',
  'procfile',
  'go.mod',
]);

const IGNORED_FOLDERS = new Set([
  'node_modules',
  'target',
  'dist',
  'build',
  'out',
  'vendor',
  '.git',
  '.next',
  '.venv',
  'venv',
  '__pycache__',
  'coverage',
]);

const IGNORED_FILES =
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|composer\.lock)$|\.min\.(js|css)$/i;

export const isLogicalFile = (path: string) => {
  const parts = path.split('/');
  const name = parts.pop()!.toLowerCase();

  if (IGNORED_FILES.test(path)) return false;
  // Compare whole folder names, so src/builder.ts is not mistaken for build/.
  if (parts.some((folder) => IGNORED_FOLDERS.has(folder))) return false;

  if (CODE_FILENAMES.has(name)) return true;
  return name.includes('.') && CODE_EXTENSIONS.has(name.split('.').pop()!);
};

const HERO_FILES = new Set([
  'readme.md',
  'readme.rst',
  'readme.mdx',
  'package.json',
  'cargo.toml',
  'pyproject.toml',
  'requirements.txt',
  'go.mod',
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  'composer.json',
  'pubspec.yaml',
  'dockerfile',
]);

/** Root-level files that describe the project best. */
export const isHeroFile = (path: string) => HERO_FILES.has(path.toLowerCase());

const LOW_VALUE =
  /(^|\/)(tests?|__tests__|__mocks__|fixtures?|examples?|docs?|\.github)\/|\.(test|spec)\./i;

const queryWords = (query: string) =>
  (query.toLowerCase().match(/[a-z0-9_]{3,}/g) ?? []).filter(
    (word) =>
      !/^(the|and|how|what|where|when|why|does|this|that|with|from|for|are|can|you|project|repo|code|file|files|explain|work|works)$/.test(
        word,
      ),
  );

/**
 * Orders files by how useful they are and keeps the first `limit`, so that huge
 * repositories still fit inside the free Gemini quota.
 */
export const rankFiles = (paths: string[], limit: number, query = '') => {
  const words = queryWords(query);
  const score = (path: string) => {
    const lower = path.toLowerCase();
    return (
      words.filter((word) => lower.includes(word)).length * 20 -
      path.split('/').length -
      (LOW_VALUE.test(path) ? 10 : 0) +
      (isHeroFile(path) ? 10 : 0)
    );
  };
  return paths
    .map((path) => ({ path, score: score(path) }))
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, limit)
    .map((entry) => entry.path);
};

/** Picks files by name only. Used when the AI file selection is unavailable. */
export const matchFilesByName = (
  paths: string[],
  query: string,
  limit: number,
) => {
  const words = queryWords(query);
  const matches = paths.filter((path) =>
    words.some((word) => path.toLowerCase().includes(word)),
  );
  return rankFiles(
    matches.length > 0 ? matches : paths.filter(isHeroFile),
    limit,
    query,
  );
};
