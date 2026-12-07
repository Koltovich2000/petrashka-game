import assert from 'node:assert/strict';
import test from 'node:test';
import {advancePigGesture,startPigGesture} from './pigGesture';

const belly={left:0,top:0,width:100,height:70};

test('only a return stroke across the belly counts',()=>{
 const gesture=startPigGesture(50,35,belly)!;
 assert.equal(advancePigGesture(gesture,75,35),'moving');
 assert.equal(advancePigGesture(gesture,65,35),'moving');
 assert.equal(advancePigGesture(gesture,50,35),'complete');
 assert.equal(advancePigGesture(gesture,25,35),'moving');
 assert.equal(advancePigGesture(gesture,50,35),'complete');
});

test('a tap, short movement or motion far outside the belly does not count',()=>{
 const gesture=startPigGesture(50,35,belly)!;
 assert.equal(advancePigGesture(gesture,58,35),'moving');
 assert.equal(advancePigGesture(gesture,50,35),'moving');
 assert.equal(advancePigGesture(gesture,75,35),'moving');
 assert.equal(advancePigGesture(gesture,50,-30),'invalid');
 assert.equal(startPigGesture(-1,5,belly),null);
});

test('a swipe can cross its starting point between pointer events',()=>{
 const gesture=startPigGesture(50,35,belly)!;
 assert.equal(advancePigGesture(gesture,90,35),'moving');
 assert.equal(advancePigGesture(gesture,31,37),'complete');
});

test('a short diagonal rub counts on the smaller room pig',()=>{
 const gesture=startPigGesture(33,22,{left:0,top:0,width:56,height:30})!;
 assert.equal(advancePigGesture(gesture,43,33),'moving');
 assert.equal(advancePigGesture(gesture,33,23),'complete');
});
