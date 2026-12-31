import assert from 'node:assert/strict';
import { parseSongsFromText } from '../packages/core/src/bingo.mjs';

for (const [line, artist, title] of [
  ['Txarango - Som riu', 'Txarango', 'Som riu'],
  ['Els Amics de les Arts - Jean-Luc', 'Els Amics de les Arts', 'Jean-Luc'],
  ['Jay-Z - 99 Problems', 'Jay-Z', '99 Problems'],
  ['Jay-Z – Anti-Hero', 'Jay-Z', 'Anti-Hero'],
  ['Queen - Bohemian Rhapsody - Remastered 2011', 'Queen', 'Bohemian Rhapsody'],
  ['Manel-Teresa Rampell', 'Manel', 'Teresa Rampell'],
  ['Sense separador', 'Sense separador', '(sense títol)'],
]) {
  assert.deepEqual(parseSongsFromText(line), [{ artist, title }], line);
}

console.log('unit-songs passed');
