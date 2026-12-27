import type {Sheet} from "./csv.ts"
export type Step={id:string}&(
 |{type:"Rename",column:string,to:string}
 |{type:"Remove"|"Trim"|"Reorder",columns:string[]}
 |{type:"Split",column:string,delimiter:string,left:string,right:string}
 |{type:"Exclude",column:string,value:string}
 |{type:"Date",column:string,format:"DD/MM/YYYY"|"MM/DD/YYYY"|"YYYY-MM-DD"})
export type Recipe={id:string,name:string,updated:number,version:1,steps:Step[]}
export type Warning={record:number,column:string,value:string,reason:string,step:number}
export type Result=Sheet&{warnings:Warning[],counts:number[],extra:string[],error?:string,broken?:number}
export function run(input:Sheet,recipe:Pick<Recipe,"version"|"steps">):Result{
 const result:Result={headers:input.headers.slice(),rows:input.rows.map(r=>r.slice()),records:input.records.slice(),counts:[],warnings:[],extra:[]}
 if(recipe.version!==1)return {...result,error:"Unsupported Recipe version"}
 return result
}
