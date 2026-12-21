export function trail(visited=[]) {
  const seen=new Set(visited);
  let position="";
  return {
    visit(floor,x,z){
      const key=[floor,x,z].join(",");
      if(position===key)return false;
      position=key;
      seen.add(key);
      return true;
    },
    has:(floor,x,z)=>seen.has([floor,x,z].join(",")),
    get position(){return position;},
    save:()=>[...seen]
  };
}

// Directed edges may have different requirements on each side. Linked
// destinations can cross levels without assuming a fixed or rectangular map.
export function traverse(from,direction,edge,allowed) {
  const first=edge(from,direction);
  if(!first||!allowed(first))return null;
  const path=[],seen=new Set();
  let link=first;
  while(link){
    if(seen.has(link.to)||path.length>=256)throw new Error("exploration: cyclic or excessive transfer");
    seen.add(link.to);
    path.push(link.to);
    link=link.transfer ? edge(link.to,"transfer") : null;
    if(link&&!allowed(link))return null;
  }
  return path;
}
