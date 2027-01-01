import test from 'node:test';
import assert from 'node:assert/strict';
import {roadWidth,trafficLaneOffset} from '../src/road-widths.js';

const CAR={primary:12,secondary:10,residential:6.5,service:4.5};
const WALK={footway:3};
const MOSTOLES={primary:12,secondary:10,tertiary:8,residential:6,living_street:5,service:3.8};

test('city road profile keeps avenues wider than residential and service streets',()=>{
 assert.equal(roadWidth({highway:'primary'},MOSTOLES,CAR,WALK),12);
 assert.equal(roadWidth({highway:'tertiary'},MOSTOLES,CAR,WALK),8);
 assert.equal(roadWidth({highway:'residential'},MOSTOLES,CAR,WALK),6);
 assert.equal(roadWidth({highway:'service'},MOSTOLES,CAR,WALK),3.8);
 assert.ok(roadWidth({highway:'primary'},MOSTOLES,CAR,WALK)>roadWidth({highway:'residential'},MOSTOLES,CAR,WALK));
 assert.ok(roadWidth({highway:'residential'},MOSTOLES,CAR,WALK)>roadWidth({highway:'service'},MOSTOLES,CAR,WALK));
});

test('measured OSM width takes precedence over city profile',()=>{
 assert.equal(roadWidth({highway:'residential',width:'7.25'},MOSTOLES,CAR,WALK),7.25);
 assert.equal(roadWidth({highway:'residential',width:'0.4'},MOSTOLES,CAR,WALK),6);
});

test('unknown road types fall back to shared defaults and lane offset stays bounded',()=>{
 assert.equal(roadWidth({highway:'footway'},MOSTOLES,CAR,WALK),3);
 assert.equal(roadWidth({highway:'unknown'},MOSTOLES,CAR,WALK),null);
 assert.equal(trafficLaneOffset(3.8),1.45);
 assert.equal(trafficLaneOffset(12),3);
 assert.equal(trafficLaneOffset(30),3.2);
});
