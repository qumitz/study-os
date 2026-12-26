import test from 'node:test';
import assert from 'node:assert/strict';
import {journalCsv} from '../src/lib/journalCsv.ts';
test('Journal exports real cells, zero and empty grades without damaging Cyrillic', () => {
  assert.equal(journalCsv([['ФИО', '01.12'], ['Иванов; И.И.',0],['Сидоров',null]]),
    '\uFEFF"ФИО";"01.12"\r\n"Иванов; И.И.";"0"\r\n"Сидоров";""\r\n');
});
test('CSV escapes quotes, newlines, and formula-like text in student names', () => {
  assert.equal(journalCsv([['Фамилия "Имя"\nА.', '=SUM(A1:B2)']]),
    '\uFEFF"Фамилия ""Имя""\nА.";"\'=SUM(A1:B2)"\r\n');
});
