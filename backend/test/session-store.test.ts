import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'mysql2/promise';
import { verifySessionTable } from '../src/db/session-store';

test('session table verification checks the configured persistent session columns', async () => {
  let query: string | undefined;
  const pool = {
    query: async (sql: string) => {
      query = sql;
      return [[], []];
    }
  } as unknown as Pool;

  await verifySessionTable(pool, 'cx_issue_tracking');
  assert.match(query ?? '', /session_id/);
  assert.match(query ?? '', /expires/);
  assert.match(query ?? '', /data/);
  assert.match(query ?? '', /sessions/);
});

test('missing or incompatible session table gives a provisioning hint', async () => {
  const pool = {
    query: async () => {
      throw new Error('ER_NO_SUCH_TABLE');
    }
  } as unknown as Pool;

  await assert.rejects(
    verifySessionTable(pool, 'cx_issue_tracking'),
    /cx_issue_tracking\.sessions.*database\/provision-sessions\.sql/
  );
});
