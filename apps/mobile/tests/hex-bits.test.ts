import { describe, expect, it } from 'vitest';
import { hexBits, shortName } from '../src/domain/hexBits';
import { testKnowledge } from './helpers';

describe('hexBits', () => {
  it('matches the knowledge library for all 64', async () => {
    const { library } = await testKnowledge();
    for (let id = 1; id <= 64; id++) expect(hexBits(id)).toEqual([...library.getHexagram(id).bitsBottomUp]);
  });
  it('short names', () => {
    expect(['泽火革', '乾为天', '水火既济', '天风姤'].map(shortName)).toEqual(['革', '乾', '既济', '姤']);
  });
});
