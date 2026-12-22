// Compare JSON records by field, including missing keys and type changes.
export function recordChanges(a,b,fields=[...new Set([...Object.keys(a),...Object.keys(b)])]) {
  const changes=[];
  function diff(left,right,path){
    if(left===right)return;
    if(left&&right&&typeof left==="object"&&typeof right==="object"&&
       Array.isArray(left)===Array.isArray(right)){
      for(const key of new Set([...Object.keys(left),...Object.keys(right)]))
        diff(Object.hasOwn(left,key)?left[key]:undefined,Object.hasOwn(right,key)?right[key]:undefined,[...path,key]);
    }else changes.push({path,left,right});
  }
  for(const key of fields)diff(Object.hasOwn(a,key)?a[key]:undefined,Object.hasOwn(b,key)?b[key]:undefined,[key]);
  return changes;
}

export function filterRecords(rows,query,text=String) {
  const term=query.trim().toLowerCase();
  return rows.filter(row=>!term||text(row).toLowerCase().includes(term));
}

// Coordinates are in the map's own viewBox after undoing screen transforms.
export function gridPick(x,y,{size,pad=0,rows,cols}) {
  if(!(size>0)||![x,y,size,pad].every(Number.isFinite))return null;
  const row=Math.floor((y-pad)/size),col=Math.floor((x-pad)/size);
  return row>=0&&row<rows&&col>=0&&col<cols?{row,col}:null;
}
