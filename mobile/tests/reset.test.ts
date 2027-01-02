import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseResetLink } from '../src/lib/reset.ts';
import { reportFileName, periodRange } from '../src/lib/report.ts';

test('link reset password dibaca, link lain diabaikan', () => {
  assert.deepEqual(parseResetLink('datingbudget://reset#access_token=a&refresh_token=b&type=recovery'), { access: 'a', refresh: 'b' });
  assert.deepEqual(parseResetLink('datingbudget://reset#error=x&error_description=Link+has+expired'), { error: 'Link has expired' });
  assert.deepEqual(parseResetLink('datingbudget://reset#access_token=a&refresh_token=b&type=magiclink'), { error: 'That reset link is not valid.' });
  assert.equal(parseResetLink('datingbudget://join?code=ABCD2345'), null);
});

test('nama file PDF berisi nama, rentang tanggal, dan jam ekspor', () => {
  const now = new Date(2027, 0, 2, 0, 18);
  assert.equal(reportFileName('Salwa F.', periodRange('month', 0, now), 'all', now),
    'DatingBudget_Salwa-F_2027-01-01_to_2027-01-31_All_exported_2027-01-02_0018.pdf');
  assert.equal(reportFileName('💕', periodRange('day', 0, now), 'dating', now),
    'DatingBudget_User_2027-01-02_Dating_exported_2027-01-02_0018.pdf');
});
