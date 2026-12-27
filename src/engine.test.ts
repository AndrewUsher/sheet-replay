import {test} from "node:test"
import assert from "node:assert/strict"
import {run,required,plan,type Step} from "./engine.ts"
import {parseCSV} from "./csv.ts"
const execute=(text:string,...steps:Step[])=>run(parseCSV(text),{version:1,steps})
test("draft copies input and rejects unknown versions",()=>{
 const input=parseCSV("A\nx")
 const out=execute("A\nx")
 assert.deepEqual(out.rows,input.rows)
 run(input,{version:1,steps:[]}).rows[0][0]="y"
 assert.equal(input.rows[0][0],"x")
 assert.ok(run(input,{version:2 as 1,steps:[]}).error)
})
test("preflight walks zero-row dependencies",()=>{
 const steps:Step[]=[{id:"1",type:"Rename",column:"A",to:"Name"},{id:"2",type:"Split",column:"Name",delimiter:" ",left:"First",right:"Last"},{id:"3",type:"Remove",columns:["Last"]}]
 assert.deepEqual(required(steps),["A"])
 assert.equal(plan(["B","A"],steps).error,undefined)
 assert.equal(execute("B",...steps).broken,0)
 assert.equal(execute("A",...steps,steps[2]).broken,3)
})
