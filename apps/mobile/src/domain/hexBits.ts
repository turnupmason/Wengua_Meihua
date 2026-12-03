/**
 * The 64 hexagrams' lines by King Wen number, bottom line first (1 = yang), as the knowledge library has
 * them (library.getHexagram(id).bitsBottomUp; tests/hex-bits.test.ts checks every one). For small
 * drawings where the library is not at hand (问事录's list).
 */
const BITS = [
  '111111', '000000', '100010', '010001', '111010', '010111', '010000', '000010', '111011', '110111', '111000', '000111', '101111', '111101', '001000', '000100',
  '100110', '011001', '110000', '000011', '100101', '101001', '000001', '100000', '100111', '111001', '100001', '011110', '010010', '101101', '001110', '011100',
  '001111', '111100', '000101', '101000', '101011', '110101', '001010', '010100', '110001', '100011', '111110', '011111', '000110', '011000', '010110', '011010',
  '101110', '011101', '100100', '001001', '001011', '110100', '101100', '001101', '011011', '110110', '010011', '110010', '110011', '001100', '101010', '010101',
];

/** Six lines, bottom first; an unknown id gives six broken lines. */
export function hexBits(id: number): number[] {
  return [...(BITS[id - 1] ?? '000000')].map(Number);
}

/** 革 for 泽火革, 乾 for 乾为天, 既济 for 水火既济. */
export function shortName(name: string): string {
  const i = name.indexOf('为');
  return i > 0 ? name.slice(0, i) : name.slice(2) || name;
}
