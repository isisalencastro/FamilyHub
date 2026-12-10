import { describe, expect, test } from 'vitest';
import { dataLocal, periodo, semanaLocal } from './datas';

describe('datas', () => {
    test('às 22h ainda é hoje', () => expect(dataLocal(new Date(2026, 11, 10, 22))).toBe('2026-12-10'));
    test('semana ISO na virada do ano', () => {
        expect(semanaLocal(new Date(2026, 11, 31))).toBe('2026-W53');
        expect(semanaLocal(new Date(2027, 0, 3))).toBe('2026-W53');
        expect(semanaLocal(new Date(2027, 0, 4))).toBe('2027-W01');
        expect(semanaLocal(new Date(2024, 11, 30))).toBe('2025-W01');
    });
    test('período da mensal', () => expect(periodo('mensal', new Date(2026, 0, 31))).toBe('2026-01'));
});
