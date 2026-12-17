import test from 'node:test'
import assert from 'node:assert/strict'
import {ballot, castVote, tally} from '../src/core/vote.ts'

test('ballot exposes only neutral fields', () => {
  const setup = {label:'Tool',prompt:'Secret',originalFilename:'tool.png'}
  assert.deepEqual(ballot({id:'1',question:'Which?',options:{a:setup,b:setup}}),
    {question:'Which?',left:'/polls/1/image/left',right:'/polls/1/image/right'})
})
test('opposite display orders maintain the same option identity', () => {
  for (const [side,flipped,id] of [['left',false,'a'],['right',true,'a'],['left',true,'b'],['right',false,'b']])
    assert.equal(castVote('1','v',side,flipped,[]).option,id)
})
test('one vote per poll and voter, independent totals and ties', () => {
  const votes = [castVote('1','v','left',false,[])]
  assert.throws(()=>castVote('1','v','right',true,votes),/Already/)
  votes.push(castVote('2','v','right',false,votes))
  assert.equal(tally('1',votes).winner,'a')
  votes.push(castVote('1','w','left',true,votes))
  assert.deepEqual(tally('1',votes),{a:1,b:1,total:2,winner:null})
  assert.equal(tally('3',votes).total,0)
})
test('malformed input rejected', () => {
  for (const [id,side,swap] of [['','left',true],['v','center',false],['v','right','false']])
    assert.throws(()=>castVote('1',id,side,swap,[]),/Invalid/)
})
