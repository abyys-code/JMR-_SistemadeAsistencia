import assert from 'node:assert/strict';
import {lastAccess} from '../src/utils/lastAccess.js';
const now=new Date('2026-01-01T05:10:00Z');
assert.equal(lastAccess(null,now),'Sin acceso registrado');
assert.match(lastAccess('2026-01-01T05:00:00Z',now),/^Hoy,/);
assert.match(lastAccess('2026-01-01T04:50:00Z',now),/^Ayer,/);
assert.match(lastAccess('2025-12-30T04:50:00Z',now),/^29\/12\/2025,/);
console.log('PASS: último acceso en Lima, NULL, medianoche y cambio de año.');
