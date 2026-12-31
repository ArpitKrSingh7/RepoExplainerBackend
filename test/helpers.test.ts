import test from 'node:test';
import assert from 'node:assert/strict';
import { extractGithubInfo } from '../src/helpers/githubUrl.js';
import {
  isLogicalFile,
  matchFilesByName,
  rankFiles,
} from '../src/helpers/logicalFilter.js';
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
