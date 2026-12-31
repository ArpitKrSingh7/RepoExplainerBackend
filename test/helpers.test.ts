import test from 'node:test';
import assert from 'node:assert/strict';
import { extractGithubInfo } from '../src/helpers/githubUrl.js';
import {
  isLogicalFile,
  matchFilesByName,
  rankFiles,
} from '../src/helpers/logicalFilter.js';
import { cleanParts } from '../src/helpers/architecture.js';
import { fitPrompt } from '../src/services/ollama.service.js';
import { notebookToText } from '../src/services/github.service.js';

test('accepts every common form of a GitHub link', () => {
  for (const url of [
    'https://github.com/facebook/react',
    ' github.com/facebook/react/ ',
    'https://www.github.com/facebook/react.git',
    'https://github.com/facebook/react?tab=readme-ov-file',
    'https://github.com/facebook/react#readme',
    'https://github.com/facebook/react/tree/main/packages',
    'git@github.com:facebook/react.git',
  ])
    assert.deepEqual(
      extractGithubInfo(url),
      { owner: 'facebook', repo: 'react' },
      url,
    );
  assert.equal(extractGithubInfo('github.com/vercel/next.js')?.repo, 'next.js');
});

test('rejects anything else', () => {
  for (const url of [
    '',
    'hello',
    'https://github.com/facebook',
    'https://gitlab.com/a/b',
    'https://evil.com/?u=github.com/a/b',
  ])
    assert.equal(extractGithubInfo(url), null, url);
});

test('keeps source files and drops generated ones', () => {
  for (const path of [
    'src/builder.ts',
    'src/distance.py',
    'App.tsx',
    'Main.java',
    'model.ipynb',
    'Dockerfile',
    'src/targets.go',
  ])
    assert.ok(isLogicalFile(path), path);
  for (const path of [
    'node_modules/a/index.js',
    'packages/a/dist/index.js',
    'package-lock.json',
    'logo.png',
    'jquery.min.js',
    'LICENSE',
  ])
    assert.ok(!isLogicalFile(path), path);
});

test('ranks files that match the question first', () => {
  const paths = ['README.md', 'src/a.ts', 'src/middlewares/auth.ts'];
  assert.equal(rankFiles(paths, 1, 'how is auth handled?')[0], paths[2]);
  assert.equal(rankFiles(paths, 1)[0], 'README.md');
  assert.deepEqual(matchFilesByName(paths, 'explain this project', 3), [
    'README.md',
  ]);
});

test('reads notebooks without their outputs', () => {
  const text = notebookToText(
    JSON.stringify({
      cells: [
        { cell_type: 'markdown', source: ['# Title'] },
        { cell_type: 'code', source: 'x = 1', outputs: ['BIG_IMAGE'] },
      ],
    }),
  );
  assert.match(text, /# Title[\s\S]*x = 1/);
  assert.doesNotMatch(text, /BIG_IMAGE/);
});

test('shortens files evenly for the backup model and keeps the question', () => {
  const files = `Source files:\n--- FILE: a.ts ---\n${'a'.repeat(9000)}\n\n--- FILE: b.ts ---\nshort\n\n--- FILE: c.ts ---\n${'c'.repeat(9000)}`;
  const text = fitPrompt(`${files}\n\nQuestion: why?`, 5000);
  assert.ok(text.length <= 5000, String(text.length));
  assert.ok(text.endsWith('\n\nQuestion: why?'));
  assert.match(text, /FILE: b\.ts ---\nshort/);
  assert.ok(text.split('a').length > 2000 && text.split('c').length > 2000);
  assert.equal(fitPrompt('small'), 'small');
});

test('keeps only links between parts that are in the diagram', () => {
  const part = (name: string, uses: string[] = []) => ({
    name,
    role: '',
    uses,
  });
  const parts = cleanParts([
    part('App ', ['App', 'Router', 'Router', 'Nowhere']),
    part('Router', ['App']),
    part('Router'),
    part(' '),
  ]);
  assert.deepEqual(parts, [part('App', ['Router']), part('Router')]);
  assert.equal(cleanParts([...'abcdefgh'].map((n) => part(n))).length, 6);
});
