import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleProject, validateProject, sceneAt, sceneStart, totalDuration, formatTime, makeDirectorPrompt } from '../src/project.js';
import { parseCodexOutput } from '../scripts/codex-plan.mjs';

test('sample is a valid 15 second project', () => {
  const p = validateProject(sampleProject());
  assert.equal(totalDuration(p), 15);
  assert.equal(p.scenes.length, 3);
  assert.equal(p.aspect, '16:9');
});
test('timeline resolves boundaries and clamps progress', () => {
  const p = sampleProject();
  assert.equal(sceneAt(p, 4.99).index, 0);
  assert.equal(sceneAt(p, 5).index, 1);
  assert.equal(sceneAt(p, 15).progress, 1);
  assert.equal(sceneStart(p, 2), 10);
  assert.equal(formatTime(65.9), '01:05');
});
test('invalid imports are rejected', () => {
  const p = sampleProject();
  p.scenes[0].action = 'drive';
  assert.throws(() => validateProject(p), /Unsupported/);
  p.scenes[0].action = 'watch'; p.scenes[0].duration = 0;
  assert.throws(() => validateProject(p), /duration/);
  assert.throws(() => validateProject({ ...sampleProject(), scenes: [] }), /scenes/);
});
test('director prompt includes renderer limits and premise', () => {
  const p = sampleProject(), prompt = makeDirectorPrompt(p);
  assert.ok(prompt.includes(p.premise));
  assert.match(prompt, /one or two seated characters/);
  assert.match(prompt, /JSON/);
});
test('Codex output is parsed and validated', () => {
  const p = sampleProject(); p.scenes[0].cast = 2; p.scenes[0].speaker = 'secondary';
  const output = JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: JSON.stringify(p) } });
  const parsed = parseCodexOutput(output);
  assert.equal(parsed.scenes[0].cast, 2);
  assert.equal(parsed.scenes[0].speaker, 'secondary');
  assert.throws(() => parseCodexOutput('no result'));
});
test('AI-selected duration survives validation and instructs the director', () => {
  const p = validateProject(sampleProject());
  assert.equal(p.targetDuration, null);
  assert.match(makeDirectorPrompt(p), /Choose an appropriate total duration/);
  p.targetDuration = 180;
  assert.equal(validateProject(p).targetDuration, 180);
  assert.match(makeDirectorPrompt(p), /180 seconds/);
});
