// Run: node test/checked.test.mjs   (Node 23+ runs the .ts directly)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isChecked, addChecked, removeChecked, asgmtIdFromHref, parseBackup, mergeCourses } from '../src/checked.ts';

const CHEM='Chemistry: CHEM - A', CHEM_CAL='Chemistry : CHEM - A ';

test('same-named assignments in one course stay distinct when both have ids', ()=>{
    const c=addChecked([], CHEM, 'Classwork', '/assignment/1');
    assert.equal(isChecked(c, CHEM, 'Classwork', '/assignment/1'), true);
    assert.equal(isChecked(c, CHEM, 'Classwork', '/assignment/2'), false);
});
test('same name in a different course is not checked', ()=>{
    const c=addChecked([], CHEM, 'Quiz', '/assignment/1');
    assert.equal(isChecked(c, 'Biology', 'Quiz', '/assignment/9'), false);
    assert.equal(isChecked(c, 'Biology', 'Quiz', null), false);
});
test('home-page check (id) shows on calendar (no id) via name; course spacing ignored', ()=>{
    const c=addChecked([], CHEM, 'Lab 3', '/assignment/1');
    assert.equal(isChecked(c, CHEM_CAL, 'Lab 3', null), true);
});
test('legacy string entries still match by name', ()=>{
    const c=[{ name: CHEM, noSpacesName: 'x', checked: ['Lab 3'] }];
    assert.equal(isChecked(c, CHEM, 'Lab 3', '/assignment/7'), true);
    assert.equal(isChecked(removeChecked(c, CHEM, 'Lab 3', '/assignment/7'), CHEM, 'Lab 3', null), false);
});
test('uncheck by id removes only that one', ()=>{
    let c=addChecked([], CHEM, 'Classwork', '/assignment/1');
    c=addChecked(c, CHEM, 'Classwork', '/assignment/2');
    c=removeChecked(c, CHEM, 'Classwork', '/assignment/1');
    assert.equal(isChecked(c, CHEM, 'Classwork', '/assignment/1'), false);
    assert.equal(isChecked(c, CHEM, 'Classwork', '/assignment/2'), true);
});
test('add and remove never mutate their input', ()=>{
    const c0=addChecked([], CHEM, 'A', null), snap=JSON.stringify(c0);
    addChecked(c0, CHEM, 'B', null); removeChecked(c0, CHEM, 'A', null);
    assert.equal(JSON.stringify(c0), snap);
});
test('two writers against the latest copy both survive (what the background queue relies on)', ()=>{
    let stored=[];
    stored=addChecked(stored, CHEM, 'From tab A', null);
    stored=addChecked(stored, 'Biology', 'From tab B', null);
    assert.equal(isChecked(stored, CHEM, 'From tab A', null) && isChecked(stored, 'Biology', 'From tab B', null), true);
});
test('ids: numeric path kept, junk links rejected', ()=>{
    assert.equal(asgmtIdFromHref('https://app.schoology.com/assignment/123456/info'), '/assignment/123456/info');
    assert.equal(asgmtIdFromHref('/event/42'), '/event/42');
    assert.equal(asgmtIdFromHref('#'), null);
    assert.equal(asgmtIdFromHref(null), null);
});
test('backup: accepts export and bare array, rejects junk, merges without losing checks', ()=>{
    const exported={ courses: [{ name: CHEM, noSpacesName: '', checked: ['Old', { name: 'New', id: '/assignment/3' }] }] };
    assert.equal(parseBackup(exported).length, 1);
    assert.equal(parseBackup(exported.courses).length, 1);
    assert.throws(()=>parseBackup({ nope: 1 }));
    assert.throws(()=>parseBackup([{ name: 5, checked: [] }]));
    assert.throws(()=>parseBackup([{ name: 'x', checked: [{ id: 3 }] }]));
    const merged=mergeCourses(addChecked([], CHEM, 'Mine', null), parseBackup(exported));
    for (const [n, id] of [['Mine', null], ['Old', null], ['New', '/assignment/3']])
        assert.equal(isChecked(merged, CHEM, n, id), true, n);
});
