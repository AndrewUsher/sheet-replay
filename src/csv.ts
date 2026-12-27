import Papa from "papaparse";
export type Sheet = {headers:string[],rows:string[][],records:number[]}
export function parseCSV(text:string):Sheet {
 const result=Papa.parse<string[]>(text,{delimiter:",", skipEmptyLines:true})
 const [first=[],...rows]=result.data
 const headers=first.map(name=>name.trim())
 return {headers,rows,records:rows.map((_,i)=>i+2)}
}
