import { test } from 'node:test'
import assert from 'node:assert/strict'
import { caption, decode, denoise } from '../web/src/pixel/sample.js'
test('caption limits, conditional and unconditional batches, and vocabulary checks',()=>{
  const ids=caption('RED apple with leaf',{red:12,apple:101,leaf:80})
  assert.equal(ids.length,24)
  assert.deepEqual([...ids.slice(0,5)],[12n,101n,1n,80n,0n])
  assert.equal(ids[12],2n)
  assert.throws(()=>caption('constructor',{}),/short English/)
})
test('seeded noise, time schedule, channel guidance and transparency',async()=>{
  const sample=async seed=>{
    const starts=[]
    const output=await denoise(seed,(state,time,i)=>{
      starts.push([state[0],time])
      assert.equal(state.length,1024)
      assert.equal(i,starts.length-1)
      const result=new Float32Array(2048)
      result.fill(0.5,0,1024)
      return result
    })
    assert.equal(starts.length,16)
    assert.equal(output[11],0.75)
    assert.equal(output[768],0.5)
    return starts
  }
  assert.deepEqual(await sample(4),await sample(4))
  assert.notDeepEqual(await sample(4),await sample(5))
  const state=new Float32Array(1024).fill(-1)
  const palette=Uint8Array.of(0,0,0,255,0,0,0,0,255)
  assert.throws(()=>decode(state,palette),/blank/)
  state[0]=state[768]=1
  assert.deepEqual([...decode(state,palette).slice(0,8)],[255,0,0,255,0,0,0,0])
})
