// Unit tests for the pure rules. Run with:  npx vitest run
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AI_LABEL_START_DATE,
  getWarningState,
  hasSourceType,
  readCreatedWithAi,
  resolveStartTime,
  splitLoginTemplate,
} from '../src/WarningRules';

const AI_SOURCE = 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia';

describe('readCreatedWithAi', () => {
  it('reads the option object from the entity JSON', () => {
    expect(readCreatedWithAi({ identifier: 'MyOrg.CreatedWithAI.Yes', labels: { 'en-US': 'Yes' } })).toBe('yes');
    expect(readCreatedWithAi({ identifier: 'MyOrg.CreatedWithAI.No' })).toBe('no');
  });
  it('reads a plain identifier string (SDK)', () => {
    expect(readCreatedWithAi('MyOrg.CreatedWithAI.Yes')).toBe('yes');
  });
  it('treats null, empty and unknown values as not set', () => {
    for (const value of [null, undefined, '', '  ', 42, {}, { labels: { 'en-US': 'Yes' } }, 'MyOrg.Notyes', 'MyOrg.Yes2']) {
      expect(readCreatedWithAi(value)).toBe('none');
    }
  });
  it('honours configured identifiers', () => {
    expect(readCreatedWithAi('Org.AI.True', { yesIdentifier: 'Org.AI.True' })).toBe('yes');
    expect(readCreatedWithAi('Org.AI.False', { noIdentifier: 'Org.AI.False' })).toBe('no');
  });
});

describe('hasSourceType', () => {
  it('accepts a string or an array (duplicates are fine)', () => {
    expect(hasSourceType({ 'JUMBF:ActionsDigitalSourceType': AI_SOURCE })).toBe(true);
    expect(hasSourceType({ 'JUMBF:ActionsDigitalSourceType': [AI_SOURCE, AI_SOURCE] })).toBe(true);
  });
  it('treats a missing key, an empty array, a blank string and null as no evidence', () => {
    expect(hasSourceType({})).toBe(false);
    expect(hasSourceType({ 'JUMBF:ActionsDigitalSourceType': [] })).toBe(false);
    expect(hasSourceType({ 'JUMBF:ActionsDigitalSourceType': '  ' })).toBe(false);
    expect(hasSourceType(null)).toBe(false);
  });
});

describe('resolveStartTime', () => {
  it('defaults to 2023-01-01 UTC', () => {
    expect(DEFAULT_AI_LABEL_START_DATE).toBe('2023-01-01');
    expect(resolveStartTime()).toBe(Date.UTC(2023, 0, 1));
  });
  it('uses a valid config value and falls back on an invalid one', () => {
    expect(resolveStartTime('2024-06-01')).toBe(Date.UTC(2024, 5, 1));
    expect(resolveStartTime('not a date')).toBe(Date.UTC(2023, 0, 1));
  });
});

describe('getWarningState', () => {
  it('No: no warning', () => {
    expect(getWarningState({ createdWithAi: 'no', hasSourceType: false, dateCreated: '2026-01-01' })).toBe('none');
  });
  it('Yes with a source type: no warning. Yes without: state 2', () => {
    expect(getWarningState({ createdWithAi: 'yes', hasSourceType: true })).toBe('none');
    expect(getWarningState({ createdWithAi: 'yes', hasSourceType: false })).toBe('state2');
  });
  it('not set: state 1 on or after the start date, nothing before it', () => {
    const base = { createdWithAi: 'none' as const, hasSourceType: false };
    expect(getWarningState({ ...base, dateCreated: '2023-01-01T00:00:00Z' })).toBe('state1');
    expect(getWarningState({ ...base, dateCreated: '2022-12-31T23:59:59Z' })).toBe('none');
  });
  it('not set with no date: no warning', () => {
    expect(getWarningState({ createdWithAi: 'none', hasSourceType: false, dateCreated: null })).toBe('none');
  });
  it('uses a custom start date', () => {
    const startTime = resolveStartTime('2024-06-01');
    expect(getWarningState({ createdWithAi: 'none', hasSourceType: false, dateCreated: '2024-01-01', startTime })).toBe('none');
    expect(getWarningState({ createdWithAi: 'none', hasSourceType: false, dateCreated: '2024-07-01', startTime })).toBe('state1');
  });
});

describe('splitLoginTemplate', () => {
  it('splits around {login}', () => {
    expect(splitLoginTemplate('Ask {login}, now')).toEqual(['Ask ', ', now']);
    expect(splitLoginTemplate('Plain')).toEqual(['Plain']);
  });
});
