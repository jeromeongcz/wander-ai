import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateProject, totalDuration } from '../src/project.js';

test('Phase 2 drama is a valid 120-second project', async () => {
  const source = await readFile(new URL('../productions/ang-pangalan-sa-sobre/project.json', import.meta.url), 'utf8');
  const project = validateProject(JSON.parse(source));
  assert.equal(totalDuration(project), 120);
  assert.equal(project.scenes.length, 24);
  assert.ok(project.scenes.every(scene => scene.setting === 'family-drama' && scene.cast === 2));
  assert.ok(project.scenes.some(scene => scene.focus === 'prop' && scene.prop === 'reveal'));
  assert.ok(project.scenes.some(scene => scene.prop === 'writing'));
});
