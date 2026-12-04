// 分享卦签的文件名（2026-12-04 用户：要弄成 问卦-断语）。
import { describe, expect, it } from 'vitest';
import { shareFileName } from '../src/ui/ShareCardButton';

describe('问卦-断语.png', () => {
  it('names the card after its 断语', () => {
    expect(shareFileName('这次面试能过。', '水风井')).toBe('问卦-这次面试能过.png');
  });
  it('drops marks a file name cannot carry, and spaces', () => {
    expect(shareFileName('能过 / 不能过：看"体用"?', '乾')).toBe('问卦-能过不能过：看体用.png');
  });
  it('keeps it short, without a dangling mark', () => {
    const name = shareFileName('先难后易，过程有阻，但结局向好，可以放手一试，耐心等到月底再看结果。', '乾');
    expect([...name.replace(/^问卦-|\.png$/g, '')].length).toBeLessThanOrEqual(24);
    expect(name).not.toMatch(/[，。]\.png$/);
  });
  it('falls back to the hexagram name', () => {
    expect(shareFileName('', '水风井')).toBe('问卦-水风井.png');
    expect(shareFileName(undefined, '')).toBe('问卦-卦签.png');
  });
});
